import { type NextRequest } from "next/server";
import {getSessionUser,err} from "@/lib/api-lib";
import {readPrivateMedia} from "@/lib/private-media";
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){
  const user=await getSessionUser(req);
  const {id}=await params;
  if(!user || !/^[a-f0-9-]{36}$/.test(id)) return err("File unavailable",404);
  const url=await readPrivateMedia(id,user);
  if(!url) return err("File unavailable",404);
  return new Response(null,{status:307,headers:{Location:url,"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"}});
}
