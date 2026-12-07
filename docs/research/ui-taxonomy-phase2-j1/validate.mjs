import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const path=new URL("./crosswalk.json",import.meta.url);
const bytes=readFileSync(path);
const page=readFileSync(new URL("./index.html",import.meta.url),"utf8");
const digest=page.match(/const releaseDigest="([0-9a-f]{64})";/)?.[1];
if(digest!==createHash("sha256").update(bytes).digest("hex"))throw Error("RELEASE_DIGEST");
const fixed=JSON.parse(bytes.toString("utf8"));
const repo="tetsujisugimori-coder/intelligence-ui-museum";
const refs=Object.entries(fixed.sources).map(([k,v])=>[k,v.path.replace(/^docs\/research\//,""),v.ref]);
function load(key){
 if(key==="refs")return refs;
 if(key==="repo")return repo;
 if(key==="parse")return parse.toString();
 const row=fixed.sources[key];
 const spec=row.ref+":"+row.path;
 const sha=execFileSync("git",["rev-parse",spec],{encoding:"utf8"}).trim();
 if(sha!==row.gitBlob)throw Error("SOURCE_BLOB "+key);
 return {content:execFileSync("git",["show",spec],{encoding:"utf8"}),sha};
}
const parse=(s)=>{const rows=[];let row=[],f="",q=false;for(let i=0;i<s.length;i++){let c=s[i];if(c==='"'){if(q&&s[i+1]==='"'){f+='"';i++}else q=!q;}else if(c===','&&!q){row.push(f);f=""}else if(c==="\n"&&!q){rows.push([...row,f]);row=[];f=""}else if(c!=="\r"||q)f+=c;}if(q)throw Error("csv");if(row.length||f)rows.push([...row,f]);const keys=rows.shift();return rows.map(r=>{if(r.length!==keys.length)throw Error(r.join(","));return Object.fromEntries(keys.map((k,i)=>[k,r[i]]))})};
const build=function(){
const parse=eval(load("parse")), raw=load("refs"), src=Object.fromEntries(raw.map(([k,p,ref])=>[k,{path:"docs/research/"+p,ref,gitBlob:load(k).sha}]));
const rowsBy=(k,key)=>new Map(parse(load(k).content).map((x,i)=>[+x[key],{...x,line:i+2}]));
const f=rowsBy("f","id"), s=rowsBy("s","id"), a=rowsBy("a","id"), c=rowsBy("c","展示ID");
const old=JSON.parse(load("r0").content);
const r0=new Map(old.rows.map((x,i)=>[x.id,{...x,index:i}]));
const selected={
9:"button/command/basic:button",11:"button/command/basic:button",13:"quantity/slider/basic:slider",15:"choice-control/exclusive-radio/basic:radio",17:"text/single-line/basic:text-input",18:"text/multiline/basic:multiline",19:"value/date/basic:date-time",20:"value/color/basic:color-picker",21:"quantity/numeric-field/basic:number",24:"value/file-picker/basic:file-input",
22:"text/password-visibility/basic:text-input",23:"text/search-field/basic:text-input",26:"disclosure/single-disclosure/composite:disclosure",33:"navigation/tab-selection/composite:tab-list",36:"disclosure/multiple-disclosure/composite:disclosure",49:"wait-indicator/determinate-progress/basic:progress-control",96:"choice-control/multiple-checkbox/basic:checkbox",98:"navigation/virtual-list/composite:list",106:"quantity/dual-range/basic:slider",107:"text/segmented-code/basic:text-input",108:"value/file-drop-picker/basic:file-input",111:"data/sortable-table/composite:table",118:"value/time/basic:date-time"
};
const urls="https://github.com/"+load("repo")+"/blob/";
const ref=(k,anchor)=>({key:k,locator:anchor,url:urls+src[k].ref+"/"+src[k].path+anchor});
const cats=[2,3,4,5,6,7,8].flatMap(i=>load("r"+i).content.trim().split("\n").map((line,j)=>({row:JSON.parse(line),ref:ref("r"+i,"#L"+(j+1))})));
const pilot=parse(load("pilot").content);
const exhibits=cats.map(({row:x,ref:source})=>{
 const id=x.id,links=x.relations.filter(r=>r[0]==="uses").map(r=>r[1]); const group=r0.has(id)?"r0":f.has(id)&&!s.has(id)?"f":s.get(id)?.subtype_candidate?"s":a.has(id)?"a":c.has(id)?"c":"none";
 const part=({r0:r0,f,s,a,c})[group]?.get(id); if(!part)throw Error("phase1 chain "+id);
 const origin=({r0:()=>ref("r0","#rows-"+part.index), f:()=>ref("f","#L"+part.line),s:()=>ref("s","#L"+part.line),a:()=>ref("a","#L"+part.line),c:()=>ref("c","#L"+part.line)})[group]();
 if(group==="r0") {origin.locator=`$.rows[${part.index}]`; origin.url=urls+src.r0.ref+"/"+src.r0.path;}
 const special=[89,90,91].includes(id), inherited=pilot.filter(p=>+p.exhibitId===id), statuses=[];
 let scopes=inherited.map(p=>({...p,exhibitId:id, provenance:"PILOT_105", evidence:[origin,source]}));
 if(!scopes.length){
  let [family,subtype,use]=(selected[id]??"//").split("/"), status="BOUNDARY_REVIEW", why="", tags="", key="reviewed-scope";
  if(group==="r0"){
    why=part.reason; tags=Object.entries(part.facets).map(([k,v])=>k+"="+v).join("; ");
    if(["button"].includes(part.family)&&id!==10){status="MAPPED_CANDIDATE";family=part.family;subtype=part.subtype;use="basic:button";}else status="WORKFLOW_ONLY";
  } else if(group==="f" || group==="s"){
    why=group==="f"?part.decision_basis:`${part.subtype_candidate}：${part.operation_evidence}。教材で確認した操作と候補の対応。`;
    tags=group==="f"?part.purpose_patterns:part.exhibit_function_family;
    if(family)status="MAPPED_CANDIDATE";
    else if(x.classification.composite.length||[94,99,100,109,110,159,171].includes(id))status="WORKFLOW_ONLY";
  } else if(group==="a"){why=part.reason;tags=part.operation_candidate;if(part.research_disposition==="VARIANT_ONLY")status="VARIANT_ONLY";else if(x.classification.composite.includes("workbench"))status="WORKFLOW_ONLY";}
  else if(group==="c"){why=part["契約の差"];tags=[part["操作面"],part["状態と確定境界"],part["結果面"]].join(" / ");if(part["研究判定"]==="表示変種")status="VARIANT_ONLY";else if(x.classification.composite.includes("workbench"))status="WORKFLOW_ONLY";}
  if(special){status="UNKNOWN";family=subtype=use="";}
  scopes=[{exhibitId:id, displayName:x.name, legacyCategory:x.legacyCategory, scopeKey:key,r1ComponentId:use,candidateFamilyId:family,candidateSubtypeId:subtype,mappingStatus:status,annotations:tags,reason:why,r1Ref:src[source.key].path+source.locator,evidenceRef:origin.url,provenance:"PHASE2_J1",evidence:[origin,source]}];
 }
 return {id,name:x.name,legacyCategory:x.legacyCategory,purpose:x.purpose,source,phase1:{group,origin,sourceStatus:x.status},catalog:{observedUses:links,composition:x.classification.composite,usage:x.classification.pattern,ai:x.aiHypotheses,visualize:{catalogTags:x.classification.visualize,officialProductCorrespondence:"UNKNOWN"},io:{input:x.implementation.inputs,output:x.implementation.outputs},events:x.implementation.events,state:x.implementation.state,accessibility:x.accessibility,provenance:{describedInText:typeof f.get(id)?.origin==="string"?f.get(id).origin:null,provenanceStatus:f.get(id)?.origin?"SOURCE_REVIEWED":"UNKNOWN",productCorrespondence:"UNKNOWN",reference:x.source},preservedUnknowns:x.unknowns}, scopes};
});
const aliases={
"push button":"button/command","action button":"button/command","押しボタン":"button/command","チェックボックス":"choice-control/checkbox","選択リスト":"choice-control/fixed-select","ポップオーバー":"disclosure/nonmodal-popover","スケルトン":"wait-indicator/skeleton-placeholder","loading placeholder":"wait-indicator/skeleton-placeholder"
};
const rules={
button:["動作の起動・保持を分ける。装飾のみで増やさない。","commandは押下で一操作。toggle-buttonは持続する押下状態。"],
confirmation:["確定と取消の境界をもつ。通常の押下と区別。","confirmation-dialogはその判断を別面で提示する。"],
"choice-control":["固定／編集可能・排他／複数・真偽を区別。","外観より出力の個数・状態契約を優先。"],
disclosure:["補足内容を開示する。","単一・複数・一括、モーダル性、補足側の編集有無は別の契約。外観の場所は変種。"],
"wait-indicator":["待機・進捗・内容予告の表示。","進捗量の有無、内容位置の予告を区別。"],
quantity:["数値量を設定する。","単値と両端範囲、つまみと数値直接入力を区別。"],
text:["文字列の編集・入力を行う。","単行・複数行・分割入力、隠蔽と検索フィールドの教材上の挙動が根拠。"],
value:["日付、時刻、色、ファイル等の型付き値を入力。","型と経路を区別。通常選択とドロップ併用を分ける。"],
navigation:["画面内または一覧で現在の表示位置を選択。","タブと仮想一覧を同型と扱わない。"],
data:["表示データに対する操作。","表の順序変更は単なる表示属性から区別する。"]
};
const definitions={};
for(const x of exhibits)for(const y of x.scopes)if(y.candidateFamilyId){
 const key=y.candidateFamilyId+"/"+y.candidateSubtypeId;
 const d=(definitions[key]??={family:y.candidateFamilyId,subtype:y.candidateSubtypeId,boundary:rules[y.candidateFamilyId],witnesses:[]});
 d.witnesses.push({exhibitId:x.id,scopeKey:y.scopeKey,rationale:y.reason,evidence:y.evidenceRef});
}
return {schemaVersion:"j1",taxonomyVersion:"phase2-proposal-0.1",adopted:false,stage3:"HOLD",baseline:{commit:raw[2][2],catalogVersion:"R1 v1",exhibits:171,categories:11,relations:cats.reduce((a,x)=>a+x.row.relations.length,0),unknowns:cats.reduce((a,x)=>a+x.row.unknowns.length,0)},pilot:{commit:raw[0][2],exhibits:20,rows:23},sources:src,definitions,aliases,exhibits};
};
const validate=function (doc,{r1Rows,pilotRows}={}){
function must(ok,code){if(!ok)throw Error(code);}
must(doc.schemaVersion==="j1"&&doc.taxonomyVersion==="phase2-proposal-0.1"&&doc.adopted===false&&doc.stage3==="HOLD","STATUS");
must(doc.baseline.commit==="b069a2729bb1a68f31038d9a95b024a8232f7ed4"&&doc.baseline.catalogVersion==="R1 v1"&&doc.baseline.relations===700&&doc.baseline.unknowns===743,"BASELINE");
must(doc.exhibits.length===171&&new Set(doc.exhibits.map(x=>x.id)).size===171&&doc.exhibits.every((x,i)=>x.id===i+1),"EXHIBIT_IDS");
must(new Set(doc.exhibits.map(x=>x.legacyCategory)).size===11,"LEGACY_COUNT");
must(Object.keys(doc.sources).length===13&&Object.values(doc.sources).every(x=>/^[a-f0-9]{40}$/.test(x.ref)&&/^[a-f0-9]{40}$/.test(x.gitBlob)&&x.path.startsWith("docs/research/")),"SOURCE_IDENTITY");
const aliases=Object.keys(doc.aliases).map(k=>k.trim().normalize("NFKC").toLowerCase());
must(new Set(aliases).size===aliases.length&&Object.values(doc.aliases).every(k=>Object.hasOwn(doc.definitions,k)),"ALIASES");
const keys=new Set(), p=[], holds=[], usedDef=new Set(), groups={}, statuses={};
for(const x of doc.exhibits){
 const obs=r1Rows?.[x.id-1];
 if(obs)must(obs.name===x.name&&obs.legacyCategory===x.legacyCategory&&JSON.stringify(obs.relations.filter(r=>r[0]==="uses").map(r=>r[1]))===JSON.stringify(x.catalog.observedUses),"R1_TRANSCRIPTION");
 must(x.scopes.length>0,"EMPTY_SCOPE");
 groups[x.phase1.group]=(groups[x.phase1.group]??0)+1;
 for(const y of x.scopes){
  must(y.exhibitId===x.id&&y.displayName===x.name&&y.legacyCategory===x.legacyCategory&&y.scopeKey,"SCOPE_IDENTITY");
  const k=x.id+":"+y.scopeKey;
  must(!keys.has(k),"DUPLICATE_SCOPE");keys.add(k);
  must(y.reason.trim()&&y.evidenceRef.startsWith("https://github.com/tetsujisugimori-coder/intelligence-ui-museum/")&&y.evidence.length>=2&&y.evidence.every(z=>Object.hasOwn(doc.sources,z.key)&&z.locator&&z.url),"MISSING_EVIDENCE");
  must(!y.r1ComponentId||x.catalog.observedUses.includes(y.r1ComponentId),"UNRELATED_USES");
  if(y.mappingStatus==="MAPPED_CANDIDATE"||y.mappingStatus==="ADDITIONAL_CANDIDATE"){
   const def=y.candidateFamilyId+"/"+y.candidateSubtypeId, d=doc.definitions[def];
   must(d&&d.family===y.candidateFamilyId&&d.subtype===y.candidateSubtypeId&&d.boundary.length===2&&d.witnesses.some(w=>w.exhibitId===x.id&&w.scopeKey===y.scopeKey),"SUBTYPE_NOT_DEFINED");
   must(y.mappingStatus==="ADDITIONAL_CANDIDATE"?!y.r1ComponentId:!!y.r1ComponentId,"OBSERVATION_BOUNDARY");usedDef.add(def);
  }else{
   must(["VARIANT_ONLY","WORKFLOW_ONLY","UNKNOWN","BOUNDARY_REVIEW"].includes(y.mappingStatus)&&!y.candidateFamilyId&&!y.candidateSubtypeId,"NO_SUBTYPE");
  }
  if([89,90,91].includes(x.id))must(y.mappingStatus==="UNKNOWN","PRODUCT_HOLD");
  if(y.mappingStatus==="UNKNOWN")holds.push(x.id);
  if(y.provenance==="PILOT_105")p.push(y);
  statuses[y.mappingStatus]=(statuses[y.mappingStatus]??0)+1;
 }
}
must(Object.keys(doc.definitions).every(k=>usedDef.has(k)),"UNUSED_DEFINITION");
must(holds.join(",")==="89,90,91","UNKNOWN_PRODUCT_SET");
must(p.length===23&&new Set(p.map(x=>x.exhibitId)).size===20&&keys.size-p.length===151,"PILOT_COVERAGE");
if(pilotRows)for(const r of pilotRows){const hit=p.find(x=>x.exhibitId===+r.exhibitId&&x.scopeKey===r.scopeKey);must(hit&&Object.entries(r).every(([k,v])=>String(hit[k])===v),"PILOT_CONTENT");}
must(Object.entries({r0:20,f:10,s:31,a:49,c:61}).every(([k,v])=>groups[k]===v),"PHASE1_COVERAGE");
must(doc.exhibits.reduce((n,x)=>n+x.catalog.preservedUnknowns.length,0)===743,"UNKNOWN_SLOTS");
return {exhibits:doc.exhibits.length,categories:11,scopeRows:keys.size,groups,statuses,definitions:usedDef.size};
};
const faults=function(validate,doc,opts){
 const controls=[
 ["EXHIBIT_IDS",d=>d.exhibits.pop()],
 ["EXHIBIT_IDS",d=>{d.exhibits[0].id=2;}],
 ["R1_TRANSCRIPTION",d=>{d.exhibits[0].legacyCategory=d.exhibits[13].legacyCategory;}],
 ["UNRELATED_USES",d=>{d.exhibits[0].scopes[0].r1ComponentId="composite:chart";}],
 ["MISSING_EVIDENCE",d=>{d.exhibits[0].scopes[0].evidence=[];}],
 ["NO_SUBTYPE",d=>{d.exhibits[89].scopes[0].candidateFamilyId="button";}],
 ["PRODUCT_HOLD",d=>{d.exhibits[90].scopes[0].mappingStatus="BOUNDARY_REVIEW";}],
 ["SUBTYPE_NOT_DEFINED",d=>{d.exhibits[0].scopes[0].candidateSubtypeId="invented";}],
 ["ALIASES",d=>{d.aliases["　押しボタン"]="button/command";}],
 ["STATUS",d=>{d.adopted=true;}],
 ["DUPLICATE_SCOPE",d=>{d.exhibits[0].scopes.push(d.exhibits[0].scopes[0]);}],
 ["PILOT_CONTENT",d=>{d.exhibits[0].scopes[0].annotations="unapproved";}],
 ["OBSERVATION_BOUNDARY",d=>{d.exhibits[3].scopes[1].r1ComponentId="basic:button";}],
 ["UNKNOWN_SLOTS",d=>{d.exhibits[0].catalog.preservedUnknowns.pop();}]
 ];
 return controls.map(([wanted,edit])=>{const clone=JSON.parse(JSON.stringify(doc));edit(clone);let actual="UNDETECTED";try{validate(clone,opts)}catch(e){actual=e.message;}return {wanted,actual,pass:wanted===actual};});
};
const opts={r1Rows:[2,3,4,5,6,7,8].flatMap(i=>load("r"+i).content.trim().split("\n").map(JSON.parse)),pilotRows:parse(load("pilot").content)};
const rebuilt=build();
if(JSON.stringify(fixed)!==JSON.stringify(rebuilt))throw Error("REGENERATION_MISMATCH");
const checks=faults(validate,fixed,opts);
console.log(JSON.stringify({stats:validate(fixed,opts),negativeControls:checks},null,2));
if(checks.some(c=>!c.pass))process.exitCode=1;
