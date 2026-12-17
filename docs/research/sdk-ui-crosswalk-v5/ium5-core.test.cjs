"use strict";
const t=require("node:test"),a=require("node:assert/strict"),c=require("./ium5-core.cjs");
const selected=(session="test")=>c.select(c.initial(session),"b");
const approved=(session="test")=>c.preview(c.bulk(c.compare(c.setInput(c.localReceive(selected(session),c.event(selected(session),"b")),30)),"approve"));
for(const id of ["a","b","c"])t("ordered V5 "+id,()=>{const s=c.select(c.initial(),id);const n=c.localReceive(s,c.event(s,id));a.equal(n.step,2);a.deepEqual(c.event(s,id).value,c.IDS[id]);});
const fault=[
["label-only",{displayLabel:"円グラフ"},"shape"],
["unconfirmed",{confirmationStatus:"pending"},"unconfirmed"],
["invalid-ID",{selectedId:"bad"},"selected-id"],
["reordered-data",{value:[20,50,30]},"ordered-values"],
["foreign",{sessionId:"different"},"foreign-session"],
["version",{schemaVersion:"0.2"},"version"],
["changed generation",{generation:2},"stale-generation"],
["changed UI",{uiId:"other"},"contract"],
["old revision",{revision:0},"stale-revision"],
["gap",{sequence:2},"out-of-order-or-gap"],
["extra",{authority:"admin"},"shape"],
["execution elevation",{executionStatus:"passed"},"contract"],
["forged receipt",{transmissionStatus:"sent"},"contract"],
["invalid sequence",{sequence:0},"sequence"],
["selected ID mismatch",{selectedId:"a",value:[10,20,70]},"selection-mismatch"]];
for(const [name,over,out] of fault)t(name,()=>{const s=selected();const x=name==="label-only"?over:c.event(s,"b",over);const n=c.localReceive(s,x);a.equal(n.events.at(-1).outcome,out);a.equal(n.step,1);a.equal(n.next,1);});
t("duplicate does not mutate",()=>{const s=selected(),e=c.event(s,"b"),n=c.localReceive(s,e),r=c.localReceive(n,e);a.equal(r.events.at(-1).outcome,"duplicate");a.equal(r.next,2);});
t("cancel invalidates existing event",()=>{const s=selected(),e=c.event(s,"b"),n=c.cancel(s);a.equal(c.localReceive(n,e).events.at(-1).outcome,"stale-revision");});
t("real mode is held",()=>{const s=c.select(c.initial("test","real"),"a");a.equal(c.localReceive(s,c.event(s,"a")).events.at(-1).outcome,"blocked-state");});
t("paused test state cannot advance",()=>{const s=c.pause(selected());a.equal(c.localReceive(s,c.event(s,"b")).events.at(-1).outcome,"blocked-state");a.equal(c.restart(s).paused,false);});
t("same-session valid preview works once",()=>{const s=approved(),n=c.finalize(s,s.preview);a.equal(n.step,5);a.deepEqual(n.result.value,[20,30,50]);a.equal(c.finalize(n,s.preview),n);});
t("different session cannot reuse identical decisions",()=>{const a1=approved("s1"),b1=approved("s2");a.equal(c.finalize(b1,a1.preview),b1);});
t("changed decision invalidates preview",()=>{const s=approved(),n=c.decide(s,1,"hold");a.equal(n.preview,null);a.equal(c.finalize(n,s.preview),n);});
t("pause cycle invalidates preview",()=>{const s=approved(),n=c.restart(c.pause(s));a.equal(n.preview,null);a.equal(c.finalize(n,s.preview),n);});
t("conditional requires nonempty purpose",()=>{const s=c.decide(approved(),1,"conditional","  ");a.equal(c.preview(s),s);const n=c.preview(c.decide(s,1,"conditional","架空条件"));a.equal(n.preview.decisions[0].condition,"架空条件");});
t("bulk clear invalidates",()=>{const s=approved(),n=c.bulk(s,"clear");a.equal(n.decisions.length,0);a.equal(n.preview,null);});
t("legacy import is inert",()=>{const x=c.readReceipt('{"schemaVersion":"0.2","authorization":true}');a.equal(x.authorization,false);a.equal(x.mode,"inspect-only");});
t("malformed & big JSON rejected",()=>{a.throws(()=>c.readReceipt("{"));a.throws(()=>c.readReceipt(" ".repeat(100001)));});
t("export does not grant operational authority",()=>{const s=approved(),n=c.finalize(s,s.preview);const output=c.receipt(n);a.equal(output.trust,"self-recorded-only");a.equal(output.result.status,"local-only");a.equal(c.readReceipt(JSON.stringify(output)).authorization,false)});
