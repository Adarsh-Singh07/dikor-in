import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { getPgPool } from "./pg";
import { ALLOWED_MEDIA_MIME_TYPES, MAX_MEDIA_SIZE_BYTES } from "./storage";

const bucket="dikor-order-media";
const prefix="/api/media/private/";
function storage(){
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key) throw new Error("Private storage not configured");
  return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}).storage;
}
async function ensureBucket(){
  const api=storage();
  let info=await api.getBucket(bucket);
  if(!info.data){
    await api.createBucket(bucket,{public:false,fileSizeLimit:MAX_MEDIA_SIZE_BYTES,allowedMimeTypes:[...ALLOWED_MEDIA_MIME_TYPES]});
    info=await api.getBucket(bucket);
  }
  if(!info.data || info.data.public) throw new Error("Private storage unavailable");
  return api.from(bucket);
}

export async function privateUpload(owner:string,mime:string,bytes:number,buffer?:Buffer) {
  const target=await ensureBucket();
  const id=randomUUID();
  const key="references/"+id;
  const url=prefix+id;
  const db=getPgPool()!;
  await db.query("insert into dikor_private.media(id,owner_id,provider,object_key,mime,bytes) values($1,$2,'supabase',$3,$4,$5)",[id,owner,key,mime,bytes]);
  const result=buffer ? await target.upload(key,buffer,{contentType:mime,upsert:false}) : await target.createSignedUploadUrl(key,{upsert:false});
  if(result.error || !result.data) throw new Error("Could not prepare private upload");
  return {url,publicUrl:url,key:url,provider:"supabase",contentType:mime,sizeBytes:bytes,
    ...("signedUrl" in result.data ? {uploadUrl:result.data.signedUrl,method:"PUT"}:{})};
}
export async function readPrivateMedia(id:string,viewer:{id:string;role:string}) {
  const media=(await getPgPool()!.query("select * from dikor_private.media where id=$1",[id])).rows[0];
  if(!media || (viewer.role!=="admin" && viewer.id!==media.owner_id)) return null;
  const store=storage().from(bucket);
  const file=await store.info(media.object_key);
  if(!file.data || Number(file.data.size)!==media.bytes || file.data.contentType!==media.mime) return null;
  const result=await store.createSignedUrl(media.object_key,90);
  return result.data?.signedUrl;
}
export async function removePrivateMedia(url:string){
  const id=url.slice(prefix.length);
  const pool=getPgPool()!;
  const entry=(await pool.query("select object_key from dikor_private.media where id=$1",[id])).rows[0];
  if(!entry) return false;
  const removed=await storage().from(bucket).remove([entry.object_key]);
  if(removed.error) throw new Error("File removal failed");
  await pool.query("delete from dikor_private.media where id=$1",[id]);
  return true;
}
export async function validatePhotos(urls:string[],owner?:string,existing:string[]=[]){
  const additions=urls.filter(url=>!existing.includes(url));
  if(!additions.length) return true;
  if(!owner||additions.some(url=>!/^\/api\/media\/private\/[0-9a-f-]{36}$/.test(url))) return false;
  const ids=Array.from(new Set(additions.map(url=>url.slice(prefix.length))));
  const rows=await getPgPool()!.query("select id from dikor_private.media where owner_id=$1 and id=any($2::uuid[])",[owner,ids]);
  return rows.rowCount===ids.length;
}
