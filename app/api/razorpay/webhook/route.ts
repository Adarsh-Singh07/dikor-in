import {createHmac,timingSafeEqual} from "node:crypto";
import {getIntent,settle} from "@/lib/settlement";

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
  if(!["payment.captured","order.paid","refund.processed","payment.refunded"].includes(event)) return new Response(null,{status:204});
  const p=payload?.payment?.entity;
  const paymentId=p?.id||payload?.refund?.entity?.payment_id;
  if(!paymentId) return new Response(null,{status:400});
  const orderId=p?.order_id || (await import("@/lib/razorpay")).getRazorpayClient().payments.fetch(paymentId).then(payment=>payment.order_id);
  const order=await orderId;
  if(!order||!await getIntent(order)) return new Response(null,{status:204});
  const outcome=await settle(order,paymentId,{id,kind:event});
  return Response.json({outcome},{status:outcome==="pending"||outcome==="mismatch"?503:200});
}
