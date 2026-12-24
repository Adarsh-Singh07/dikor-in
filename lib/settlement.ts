import {getPgPool} from "./pg";
import {db} from "./store";
import {getRazorpayClient} from "./razorpay";
import {sendPaymentReceiptEmail} from "./email";
import {paymentDecision,type Intent} from "./payment-policy";

export async function getIntent(providerOrder:string): Promise<Intent|undefined> {
  const pool=getPgPool();
  if(!pool) throw new Error("Checkout needs a database");
  return (await pool.query("select * from dikor_private.checkout where provider_order=$1",[providerOrder])).rows[0];
}

async function receipt(id:string) {
  const pool=getPgPool()!;
  const row=(await pool.query("select * from dikor_private.checkout where payment_id=$1 and receipt_sent_at is null and refunded_paise=0",[id])).rows[0];
  if(!row) return;
  const order=await db.getOrder(row.order_id);
  if(!order?.customerEmail) return;
  const sent=await sendPaymentReceiptEmail({
    to:order.customerEmail, customerName:order.customerName, orderId:order.id,title:order.title,
    paymentType:row.stage==="advance" && order.advancePct===100 ? "full":row.stage,
    amount:Number(row.paise)/100,transactionId:id,
    trackingUrl:"https://dikor.in/dashboard/orders/"+encodeURIComponent(order.id)+(order.userId && order.userId!=="u_guest"?"":"?token="+encodeURIComponent(order.trackingToken))
  });
  if(sent.success && !sent.mock) await pool.query("update dikor_private.checkout set receipt_sent_at=now() where payment_id=$1",[id]);
}

// Browser confirmations, signed provider events and reconciliation all use this path.
export async function settle(providerOrder:string,paymentId:string,event?:{id:string;kind:string}){
  const pool=getPgPool()!;
  const payment=await getRazorpayClient().payments.fetch(paymentId);
  const client=await pool.connect();
  let outcome:"capture"|"recorded"|"refund";
  try {
    await client.query("begin");
    const intent:Intent=(await client.query("select * from dikor_private.checkout where provider_order=$1 for update",[providerOrder])).rows[0];
    if(!intent) throw new Error("Missing checkout");
    const decision=paymentDecision(intent,payment,paymentId);
    if(decision==="pending" || decision==="mismatch"){
      await client.query("rollback");
      return decision;
    }
    if(event){
      const saved=await client.query("insert into dikor_private.webhook_events(event_id,payment_id,kind) values($1,$2,$3) on conflict do nothing",[event.id,paymentId,event.kind]);
      if(!saved.rowCount){await client.query("rollback");return "duplicate";}
    }
    const o=(await client.query("select * from orders where id=$1 for update",[intent.order_id])).rows[0];
    if(!o) throw new Error("Order unavailable");
    const first=intent.stage==="advance";
    const pct=Number(o.advance_pct??100);
    const advance=Math.round(o.price*pct/100);
    const due=(first?advance:o.price-advance)*100;
    const amount=Number(intent.paise)/100;
    const part=first && pct===100 ? "full":intent.stage;
    const refund=Math.max(Number(intent.refunded_paise),Number(payment.amount_refunded||0),payment.status==="refunded"?Number(intent.paise):0);
    outcome=refund ? "refund":decision;
    const newPayment=!intent.payment_id;
    if(newPayment && (!first||pct!==100||due!==Number(intent.paise)||o.status==="cancelled"||(first?o.advance_paid:(!o.advance_paid||o.balance_paid)))) {
      await client.query("rollback");
      return "mismatch";
    }
    if(newPayment) {
      await client.query("insert into payments(txnid,order_id,part,amount,status,mode,easepayid,created_at,updated_at) values($1,$2,$3,$4,'success','razorpay',$1,now(),now())",[paymentId,o.id,part,String(amount)]);
      await client.query("update dikor_private.checkout set payment_id=$2,captured_at=now() where provider_order=$1",[providerOrder,paymentId]);
    }
    if(refund>Number(intent.refunded_paise)){
      await client.query("update dikor_private.checkout set refunded_paise=$2 where provider_order=$1",[providerOrder,refund]);
      await client.query("update payments set status=$2,raw=coalesce(raw,'{}'::jsonb)||jsonb_build_object('refunded_paise',$3::bigint),updated_at=now() where txnid=$1",[paymentId,refund===Number(intent.paise)?"refunded":"partial_refund",refund]);
      await client.query("insert into dikor_private.audit(action,actor,subject) values($1,'razorpay',$2)",["refund_paise_"+refund,paymentId]);
    }
    if(newPayment || refund>Number(intent.refunded_paise)){
      const status=refund ? (refund===Number(intent.paise) && o.status!=="delivered" ? "cancelled":o.status)
        : first ? "advance_paid":"balance_paid";
      const entry={at:new Date().toISOString(),status,by:"Razorpay",note:refund?"Refunded ₹"+refund/100+" in total · "+paymentId:"Payment of ₹"+amount+" captured · "+paymentId};
      await client.query(`update orders set status=$2,advance_paid=$3,balance_paid=$4,
        events=coalesce(events,'[]'::jsonb)||$5::jsonb,updated_at=now() where id=$1`,
        [o.id,status,first?refund<Number(intent.paise):o.advance_paid,first?o.balance_paid:refund<Number(intent.paise),JSON.stringify([entry])]);
    }
    await client.query("commit");
  } catch(error) {
    await client.query("rollback");
    throw error;
  } finally {client.release();}
  if(outcome!=="refund") await receipt(paymentId).catch(()=>console.error("Receipt queued for retry"));
  return outcome;
}

export async function reconcilePayments(){
  const pool=getPgPool()!;
  await pool.query("delete from dikor_private.sessions where expires_at<now()");
  await pool.query("delete from dikor_private.limits where resets<now()");
  const result=await pool.query(`select * from dikor_private.checkout
    where (payment_id is null and created_at>now()-interval '7 days')
    or (payment_id is not null and captured_at>now()-interval '45 days' and refunded_paise<paise)
    order by checked_at asc nulls first limit 30`);
  let failures=0;
  for(const row of result.rows) {
    try{
      if(row.payment_id) await settle(row.provider_order,row.payment_id);
      else {
        const data=await getRazorpayClient().orders.fetchPayments(row.provider_order);
        for(const p of data.items||[]) if(p.captured) await settle(row.provider_order,p.id);
      }
    }catch{failures++;}
    await pool.query("update dikor_private.checkout set checked_at=now() where provider_order=$1",[row.provider_order]);
  }
  return {checked:result.rows.length,failures};
}
