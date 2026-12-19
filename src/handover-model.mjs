import {validDate, workspace} from "./model.mjs";

export const PHASES = ["moveIn", "moveOut"];
export const RATINGS = ["good", "worn", "damaged", "not checked"];
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
export const MAX_TOTAL_BYTES = 12 * 1024 * 1024;
export const MAX_BACKUP_BYTES = 96 * 1024 * 1024;
export const MAX_ITEMS = 200;
export const MAX_PHOTOS = 3;
export const blankHandover = () => ({items: []});

function string(value, limit, required = false) {
  if (typeof value !== "string" || value.length > limit || (required && !value.trim())) throw Error("Invalid inspection text");
  return value.trim();
}
function id(value) { return string(value, 100, true); }
function object(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("Invalid inspection object");
  return value;
}
function date(value) {
  if (!validDate(value)) throw Error("Invalid inspection date");
  return value;
}
function timestamp(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) throw Error("Invalid attachment timestamp");
  return value;
}
export function encodeBytes(bytes) {
  let binary = "";
  for (let i=0; i<bytes.length; i+=8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(binary);
}
export function decodeBytes(data) {
  if (typeof data !== "string" || data.length > Math.ceil(MAX_PHOTO_BYTES/3)*4 || data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw Error("Invalid photo encoding");
  const decoded = Uint8Array.from(atob(data), c => c.charCodeAt(0));
  if (decoded.length > MAX_PHOTO_BYTES || encodeBytes(decoded) !== data) throw Error("Noncanonical or oversized photo");
  return decoded;
}
export function mediaType(bytes) {
  const match = (offset, values) => values.every((v,i)=>bytes[offset+i]===v);
  if (match(0,[137,80,78,71,13,10,26,10])) return "image/png";
  if (match(0,[255,216,255])) return "image/jpeg";
  if (match(0,[82,73,70,70]) && match(8,[87,69,66,80])) return "image/webp";
  throw Error("Use a JPEG, PNG or WebP photograph (not HEIC or SVG)");
}
export async function digest(bytes) {
  if (!globalThis.crypto?.subtle) throw Error("Photo integrity requires HTTPS or localhost");
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), b=>b.toString(16).padStart(2,"0")).join("");
}
export async function makePhoto(bytes, name, attachedAt, photoId) {
  if (!(bytes instanceof Uint8Array) || bytes.length > MAX_PHOTO_BYTES) throw Error("Photo exceeds 2 MiB");
  return {id:id(photoId),name:string(name,255,true),mime:mediaType(bytes),attachedAt:timestamp(attachedAt),size:bytes.length,sha256:await digest(bytes),data:encodeBytes(bytes)};
}
function photo(raw) {
  object(raw);
  if (!Number.isSafeInteger(raw.size) || raw.size <=0 || raw.size>MAX_PHOTO_BYTES || typeof raw.sha256!=="string" || !/^[a-f0-9]{64}$/.test(raw.sha256)) throw Error("Invalid photo metadata");
  if (typeof raw.data!=="string" || raw.data.length!==Math.ceil(raw.size/3)*4) throw Error("Photo byte count mismatch");
  const bytes=decodeBytes(raw.data);
  if(bytes.length!==raw.size || mediaType(bytes)!==raw.mime) throw Error("Photo type or byte count mismatch");
  return {id:id(raw.id),name:string(raw.name,255,true),mime:raw.mime,attachedAt:timestamp(raw.attachedAt),size:raw.size,sha256:raw.sha256,data:raw.data};
}
function observation(raw) {
  if(raw===null) return null;
  object(raw);
  if(!RATINGS.includes(raw.rating)||!Array.isArray(raw.photos)||raw.photos.length>MAX_PHOTOS) throw Error("Invalid status or photo limit");
  return {date:date(raw.date),rating:raw.rating,notes:string(raw.notes,2000),photos:raw.photos.map(photo)};
}
export function item(raw) {
  object(raw);
  const out={id:id(raw.id),room:string(raw.room,80,true),name:string(raw.name,100,true),moveIn:observation(raw.moveIn),moveOut:observation(raw.moveOut)};
  if(out.moveIn&&out.moveOut&&out.moveOut.date<out.moveIn.date) throw Error("Move-out cannot precede move-in");
  return out;
}
export function allPhotos(handover) {
  return handover.items.flatMap(i=>PHASES.flatMap(p=>i[p]?.photos??[]));
}
export function byteCount(handover) {return allPhotos(handover).reduce((sum,p)=>sum+p.size,0);}
export function normalizeHandover(raw) {
  object(raw);
  if(!Array.isArray(raw.items)||raw.items.length>MAX_ITEMS) throw Error("Inspection supports up to 200 checklist items");
  // Bound aggregate declared size before base64 decoding, including adversarial imports.
  let declared=0;
  for(const candidate of raw.items) {
    object(candidate);
    for(const phase of PHASES) {
      const o=candidate[phase];
      if(o===null) continue;
      object(o);
      if(!Array.isArray(o.photos)||o.photos.length>MAX_PHOTOS) throw Error("At most 3 photos per observation");
      for(const p of o.photos) {
        object(p);
        if(!Number.isSafeInteger(p.size)||p.size<=0||p.size>MAX_PHOTO_BYTES) throw Error("Invalid photo size");
        declared+=p.size;
        if(declared>MAX_TOTAL_BYTES) throw Error("Workspace photo limit is 12 MiB");
      }
    }
  }
  const items=raw.items.map(item);
  const unique=(list,message)=>{if(new Set(list).size!==list.length) throw Error(message)};
  unique(items.map(i=>i.id),"Duplicate checklist ID");
  unique(items.map(i=>JSON.stringify([i.room.toLowerCase(),i.name.toLowerCase()])),"Duplicate room and item; use the existing item’s observation buttons");
  const h={items};
  unique(allPhotos(h).map(p=>p.id),"Duplicate photo ID");
  return h;
}
export async function verifyHandover(raw) {
  const h=normalizeHandover(raw);
  for(const p of allPhotos(h)) {
    if(await digest(decodeBytes(p.data))!==p.sha256) throw Error("Photo integrity mismatch: "+p.name);
  }
  return h;
}
export function comparison(i) {
  const a=i.moveIn, b=i.moveOut;
  if(!a||!b||a.rating==="not checked"||b.rating==="not checked") return "Incomplete";
  const delta=RATINGS.indexOf(b.rating)-RATINGS.indexOf(a.rating);
  return delta>0?"Lower recorded rating":delta<0?"Higher recorded rating":"Same recorded rating";
}
export function inspectionStats(h) {
  return {items:h.items.length,comparable:h.items.filter(i=>comparison(i)!=="Incomplete").length,lower:h.items.filter(i=>comparison(i)==="Lower recorded rating").length,unchecked:h.items.filter(i=>comparison(i)==="Incomplete").length,photos:allPhotos(h).length,bytes:byteCount(h)};
}
export async function readBackup(raw) {
  object(raw);
  if(raw.version===1) return {base:workspace(raw),handover:blankHandover()};
  if(raw.version!==2) throw Error("Unsupported backup version");
  return {base:workspace({version:1,property:raw.property,currency:raw.currency,entries:raw.entries}),handover:await verifyHandover(raw.handover)};
}
export function packBackup(base,handover) {
  return {...workspace(base),version:2,handover:normalizeHandover(handover)};
}
export function manifest(handover) {
  return {format:"rentguard-photo-manifest-v1",photos:handover.items.flatMap(i=>PHASES.flatMap(phase=>(i[phase]?.photos??[]).map(({data,...p})=>({...p,room:i.room,item:i.name,phase,observationDate:i[phase].date}))))};
}
