import {createHmac,timingSafeEqual} from "node:crypto";
import {getIntent,settle} from "@/lib/settlement";
import {query} from "@/lib/pg";

export async function POST(req:Request){
  const secret=process.env.RAZORPAY_WEBHOOK_SECRET;
  if(!secret) return new Response(null,{status:503});
  const raw=await req.text();
  const sig=req.headers.get("x-razorpay-signature")||"";
  const expected=createHmac("sha256",secret).update(raw).digest();
  if(!/^[a-f0-9]{64}$/i.test(sig)||!timingSafeEqual(expected,Buffer.from(sig,"hex"))) return new Response(null,{status:401});
  const id=req.headers.get("x-razorpay-event-id");
  if(!id) return new Response(null,{status:400});
  const {event,payload}=JSON.parse(raw);
  if(!["payment.captured","order.paid","refund.created","refund.processed","refund.failed","payment.refunded"].includes(event)) return new Response(null,{status:204});
  const p=payload?.payment?.entity;
  const r=payload?.refund?.entity;
  const paymentId=p?.id||r?.payment_id;
  if(!paymentId) return new Response(null,{status:400});
  if(r){
    const refundMeta={
      id:r.id||null,
      status:r.status||(event==="refund.processed"?"processed":event==="refund.failed"?"failed":"pending"),
      speed:r.speed_processed||r.speed_requested||"normal",
      amountPaise:Number(r.amount)||0,
      arn:r.acquirer_data?.arn||r.acquirer_data?.rrn||null,
      createdAt:r.created_at?new Date(r.created_at*1000).toISOString():new Date().toISOString(),
    };
    await query(
      "update payments set raw=coalesce(raw,'{}'::jsonb)||jsonb_build_object('refund',$2::jsonb), updated_at=now() where txnid=$1",
      [paymentId,JSON.stringify(refundMeta)]
    ).catch(()=>{});
    if(event==="refund.created"||event==="refund.failed") return Response.json({outcome:"refund_meta_updated"},{status:200});
  }
  const orderId=p?.order_id || (await import("@/lib/razorpay")).getRazorpayClient().payments.fetch(paymentId).then(payment=>payment.order_id);
  const order=await orderId;
  if(!order||!await getIntent(order)) return new Response(null,{status:204});
  const outcome=await settle(order,paymentId,{id,kind:event});
  return Response.json({outcome},{status:outcome==="pending"||outcome==="mismatch"?503:200});
}
