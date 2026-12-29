import { validWriteOrigin } from "./lib/request-origin";
import {NextResponse, type NextRequest} from "next/server";
import {randomBytes} from "node:crypto";

export function proxy(req: NextRequest) {
  const path=req.nextUrl.pathname;
  const api=path.startsWith("/api/");
  if(api && !["GET","HEAD","OPTIONS"].includes(req.method) && path!=="/api/razorpay/webhook"){
    if (!validWriteOrigin(req.headers, req.cookies.has("dikor_session")))
      return NextResponse.json({error:"Use this website to submit changes."},{status:403});
  }
  const nonce=randomBytes(18).toString("base64");
  const script="script-src 'self' 'nonce-"+nonce+"' https://checkout.razorpay.com https://www.googletagmanager.com"+(process.env.NODE_ENV==="development"?" 'unsafe-eval'":"");
  const policy=["default-src 'self'",script,"style-src 'self' 'unsafe-inline'","img-src 'self' data: blob: https:","media-src 'self' blob: https:","font-src 'self' data:","connect-src 'self' https: wss:","frame-src https://*.razorpay.com","object-src 'none'","base-uri 'self'","frame-ancestors 'self'"].join("; ");
  const headers=new Headers(req.headers);
  headers.set("x-nonce",nonce);
  headers.set("Content-Security-Policy",policy);
  const response=NextResponse.next({request:{headers}});
  response.headers.set("Content-Security-Policy",policy);
  const isPublicCatalog = path === "/api/products" && (req.method === "GET" || req.method === "HEAD");
  if ((api && !isPublicCatalog) || /^\/(admin|auth|order|dashboard|profile|invoice)(\/|$)/.test(path)) {
    response.headers.set("Cache-Control","private, no-store");
    response.headers.set("Referrer-Policy","no-referrer");
  }
  return response;
}
export const config={matcher:["/((?!_next/static|_next/image|images/|brand/|og/|favicon.ico|manifest.webmanifest|sitemap.xml|robots.txt|sw.js).*)"]};
