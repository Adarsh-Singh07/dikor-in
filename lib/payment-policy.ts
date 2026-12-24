export type Intent = {provider_order:string;order_id:string;stage:"advance"|"balance";paise:number|string;payment_id:string|null;refunded_paise:number|string};
type ProviderPayment={id:string;order_id?:string|null;amount:number|string;currency:string;status:string;captured?:boolean;amount_refunded?:number|string};
export function paymentDecision(intent:Intent, payment:ProviderPayment, paymentId:string) {
  const amount=Number(intent.paise);
  const refunded=Number(payment.amount_refunded??0);
  if(!Number.isSafeInteger(amount)||amount<100||payment.id!==paymentId||
    payment.order_id!==intent.provider_order||payment.currency!=="INR"||Number(payment.amount)!==amount||
    (intent.payment_id && intent.payment_id!==paymentId)||!Number.isSafeInteger(refunded)||refunded<0||refunded>amount) return "mismatch";
  if (refunded>0 || payment.status==="refunded") return "refund";
  if (payment.status!=="captured" || payment.captured!==true) return "pending";
  return intent.payment_id ? "recorded" : "capture";
}

export function manualDetails(value:unknown){
  if(value===undefined)value={};
  if(!value || typeof value!=="object" || Array.isArray(value))return null;
  const {reference="",method="",date=""}=value as Record<string,unknown>;
  if(typeof reference!=="string"||typeof method!=="string"||typeof date!=="string"||
    [reference,method].some(s=>s.length>80||/[\r\n<>]/.test(s)))return null;
  const today=new Date(Date.now()+19800000).toISOString().slice(0,10);
  if(date && (!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||
      new Date(date).toISOString().slice(0,10)!==date || date>today))return null;
  return {reference:reference.trim(),method:method.trim(),date};
}
