import { limitRequest } from "@/lib/rate-limit";
import { NextRequest } from "next/server";
import { db } from "@/lib/store";
import { getSessionUser, json, err } from "@/lib/api-lib";
import {

  getRazorpayConfig,

  verifyRazorpaySignature,
} from "@/lib/razorpay";
import { getIntent, settle } from "@/lib/settlement";
import { mayAccess } from "@/lib/access";

interface VerifyPaymentBody {
  razorpay_order_id?: unknown;
  razorpay_payment_id?: unknown;
  razorpay_signature?: unknown;
  orderId?: unknown;
  paymentType?: unknown;
  type?: unknown;
  trackingToken?: unknown;
}

// POST /api/verify-payment
export async function POST(req: NextRequest) {
  const quota = await limitRequest(req,"verify-payment",60,600);
  if (quota) return quota;

  let body: VerifyPaymentBody;
  try {
    body = (await req.json()) as VerifyPaymentBody;
  } catch {
    return err("Invalid JSON request body", 400);
  }

  if (!body || typeof body !== "object") {
    return err("Invalid request payload", 400);
  }

  const razorpayOrderId =
    typeof body.razorpay_order_id === "string" ? body.razorpay_order_id.trim() : "";
  const razorpayPaymentId =
    typeof body.razorpay_payment_id === "string" ? body.razorpay_payment_id.trim() : "";
  const razorpaySignature =
    typeof body.razorpay_signature === "string" ? body.razorpay_signature.trim() : "";

  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return err(
      "Missing required fields: razorpay_order_id, razorpay_payment_id, and razorpay_signature are required",
      400
    );
  }

  const intent=await getIntent(razorpayOrderId);
  if((body.paymentType??body.type??"full")!=="full")return err("Full payment only.",400);
  const stage="advance";
  if(!intent||intent.order_id!==body.orderId||intent.stage!==stage) return err("Checkout reference does not match",400);
  const [viewer,order]=await Promise.all([getSessionUser(req),db.getOrderPaymentMeta(intent.order_id)]);
  if(!order||!mayAccess(viewer,order,typeof body.trackingToken==="string"?body.trackingToken:null)) return err("Order access required",403);
  const {keySecret}=getRazorpayConfig();
  if(!keySecret||!verifyRazorpaySignature({orderId:intent.provider_order,paymentId:razorpayPaymentId,signature:razorpaySignature,keySecret})) return err("Payment verification failed",400);
  try {
    const result=await settle(intent.provider_order,razorpayPaymentId);
    if(result==="pending") return err("Payment confirmation pending. Check My orders before retrying.",409);
    if(result!=="capture"&&result!=="recorded") return err("Payment requires studio review.",409);
    return json({success:true,verified:true,alreadyPaid:result==="recorded",order:{...await db.getOrder(order.id),studioNotes:""},razorpay_order_id:razorpayOrderId,razorpay_payment_id:razorpayPaymentId});
  }catch{
    return err("Confirmation pending. Please check your order before paying again.",503);
  }
}
