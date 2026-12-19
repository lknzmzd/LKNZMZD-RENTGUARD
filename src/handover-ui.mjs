import {PHASES,MAX_PHOTOS,MAX_PHOTO_BYTES,MAX_TOTAL_BYTES,blankHandover,makePhoto,normalizeHandover,comparison,inspectionStats,byteCount,decodeBytes,manifest} from "./handover-model.mjs";

const $=id=>document.getElementById(id);
const el=(tag,text,className)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e};
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
const dateToday=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};
const phaseName=p=>p==="moveIn"?"Move-in":"Move-out";
const download=(blob,name)=>{const url=URL.createObjectURL(blob);const a=el("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
const safeFileName=p=>"rentguard-"+p.sha256.slice(0,16)+"."+({"image/jpeg":"jpg","image/png":"png","image/webp":"webp"}[p.mime]);
function button(text,action){const b=el("button",text);b.type="button";b.addEventListener("click",action);return b}
export function setupHandover({lock,notify}) {
  let handover=blankHandover(),editId=null,dirty=false;
  const form=$("inspection-form");
  const refreshStats=()=>{const s=inspectionStats(handover);$("inspection-summary").textContent=s.comparable+" of "+s.items+" items compared · "+s.lower+" lower ratings · "+s.unchecked+" incomplete · "+s.photos+" photos · "+(s.bytes/1048576).toFixed(1)+" / 12 MiB";};
  function render() {
    refreshStats();
    const root=$("inspection-list");root.replaceChildren();
    if(!handover.items.length){root.append(el("p","No checklist items yet. Add an observation or start with a standard checklist."));return;}
    const groups=new Map();
    for(const i of handover.items){const key=i.room.toLowerCase();if(!groups.has(key))groups.set(key,{name:i.room,items:[]});groups.get(key).items.push(i)}
    for(const {name:room,items} of groups.values()){
      const group=el("section",undefined,"room-group");group.append(el("h3",room));
      for(const i of items){
        const row=el("article",undefined,"inspection-item");
        const top=el("div",undefined,"sectionhead");
        top.append(el("h4",i.name),el("span",comparison(i),"comparison-label"));
        row.append(top);
        const cols=el("div",undefined,"comparison-grid");
        for(const phase of PHASES){
          const obs=i[phase],cell=el("div",undefined,"observation");
          cell.append(el("h5",phaseName(phase)));
          if(!obs)cell.append(el("p","No observation"));
          else {
            cell.append(el("strong",obs.rating),el("p",obs.date),el("p",obs.notes,"observation-notes"));
            for(const photo of obs.photos){
              const figure=el("figure",undefined,"photo");
              const img=el("img");img.src="data:"+photo.mime+";base64,"+photo.data;img.alt="Evidence attachment: "+photo.name;
              img.addEventListener("error",()=>{img.replaceWith(el("p","Preview unavailable; original bytes remain in backup."))});
              const caption=el("figcaption",photo.name+" · attached on device "+photo.attachedAt+" · SHA-256 "+photo.sha256);
              figure.append(img,caption,button("Download original",()=>download(new Blob([decodeBytes(photo.data)],{type:photo.mime}),safeFileName(photo))));
              cell.append(figure);
            }
          }
          cell.append(button(obs?"Edit observation":"Record "+phaseName(phase).toLowerCase(),()=>open(i,phase)));
          cols.append(cell);
        }
        row.append(cols,button("Remove item",()=>{if(!confirm("Remove both observations and all photos for "+i.name+"?"))return;handover={items:handover.items.filter(x=>x.id!==i.id)};if(editId===i.id)reset();render();notify("Checklist item removed. Export a new backup.")}));
        group.append(row);
      }
      root.append(group);
    }
  }
  function reset(){
    form.reset();editId=null;dirty=false;
    $("inspection-room").disabled=false;$("inspection-name").disabled=false;$("inspection-phase").disabled=false;
    $("inspection-date").value=dateToday();$("existing-photos").replaceChildren();$("inspection-save").textContent="Save observation";$("inspection-cancel").hidden=true;$("inspection-clear").hidden=true;
  }
  function open(i,phase){
    if(dirty&&!confirm("Discard unsaved inspection edits?"))return;
    reset();editId=i.id;
    $("inspection-room").value=i.room;$("inspection-name").value=i.name;$("inspection-phase").value=phase;
    $("inspection-room").disabled=true;$("inspection-name").disabled=true;$("inspection-phase").disabled=true;
    const obs=i[phase];
    if(obs){
      $("inspection-date").value=obs.date;$("inspection-rating").value=obs.rating;$("inspection-notes").value=obs.notes;
      for(const p of obs.photos){
        const label=el("label",undefined,"keep-photo"),check=el("input");check.type="checkbox";check.checked=true;check.value=p.id;
        label.append(check,document.createTextNode(" Keep "+p.name));$("existing-photos").append(label);
      }
      $("inspection-clear").hidden=false;
    }
    $("inspection-cancel").hidden=false; form.scrollIntoView({block:"start"});$("inspection-date").focus();
  }
  form.addEventListener("input",()=>{dirty=true});
  $("inspection-cancel").addEventListener("click",()=>{if(!dirty||confirm("Discard unsaved edits?"))reset()});
  $("inspection-clear").addEventListener("click",()=>{
    if(!editId||!confirm("Remove this observation and its photos?"))return;
    const phase=$("inspection-phase").value;
    handover=normalizeHandover({items:handover.items.map(i=>i.id===editId?{...i,[phase]:null}:i)});reset();render();notify("Observation removed.")
  });
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    const phase=$("inspection-phase").value;
    const previous=handover.items.find(i=>i.id===editId);
    const room=$("inspection-room").value.trim(),name=$("inspection-name").value.trim();
    const rating=$("inspection-rating").value,date=$("inspection-date").value,notes=$("inspection-notes").value;
    const kept=(previous?.[phase]?.photos??[]).filter(p=>Array.from($("existing-photos").querySelectorAll("input:checked")).some(c=>c.value===p.id));
    const files=Array.from($("inspection-files").files);
    if(files.length+kept.length>MAX_PHOTOS){notify("Maximum 3 photos per observation.");return}
    if(files.some(f=>!f.size||f.size>MAX_PHOTO_BYTES)){notify("Each photo must be between 1 byte and 2 MiB.");return}
    if(byteCount(handover)-(previous?.[phase]?.photos??[]).reduce((s,p)=>s+p.size,0)+kept.reduce((s,p)=>s+p.size,0)+files.reduce((s,f)=>s+f.size,0)>MAX_TOTAL_BYTES){notify("Workspace photo limit is 12 MiB.");return}
    const unlock=lock();
    try{
      const photos=[...kept];for(const f of files){photos.push(await makePhoto(new Uint8Array(await f.arrayBuffer()),f.name,new Date().toISOString(),uid()))}
      const updated={...(previous??{id:uid(),room,name,moveIn:null,moveOut:null}),[phase]:{date,rating,notes,photos}};
      handover=normalizeHandover({items:previous?handover.items.map(i=>i.id===previous.id?updated:i):[...handover.items,updated]});
      unlock();reset();render();notify("Observation saved in this tab. Export a backup.");
    }catch(error){unlock();notify(error.message)}
  });
  $("inspection-template").addEventListener("click",()=>{
    if(handover.items.length){notify("The starter checklist is available only in an empty inspection workspace.");return}
    const list=[["Entrance","Door and lock"],["Living room","Walls"],["Living room","Floor"],["Kitchen","Worktop"],["Kitchen","Sink and tap"],["Bathroom","Tiles"],["Bathroom","Fixtures"],["Bedroom","Walls"],["Bedroom","Floor"],["General","Windows and frames"]];
    handover=normalizeHandover({items:list.map(([room,name])=>({id:uid(),room,name,moveIn:null,moveOut:null}))});render();notify("Starter checklist added. All observations are unrecorded.")
  });
  $("manifest").addEventListener("click",()=>{download(new Blob([JSON.stringify(manifest(handover),null,2)],{type:"application/json"}),"rentguard-photo-manifest.json");notify("Manifest download requested. It contains hashes and metadata, not photo bytes.")});
  reset();render();
  return {get:()=>handover,set:value=>{handover=value;reset();render()},dirty:()=>dirty,hasData:()=>handover.items.length>0};
}
