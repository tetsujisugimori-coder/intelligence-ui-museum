(()=>{
"use strict";
const c=CORE, q=id=>document.getElementById(id);
let state=c.initial("lab-"+Math.random().toString(36).slice(2,12)), order=["a","b","c"], saved=null, oldEvent=null;
const phase=["選択","入力","比較","確認・承認","結果・次の提案"];
const action=(id,fn)=>q(id).addEventListener("click",fn);
function say(text){q("announcement").textContent=text;}
function draw(){
 const s=state;
 q("scope").textContent="セッション "+s.session+"／世代 "+s.generation+"／版 "+s.revision;
 q("phase").textContent=s.paused?"中断中":s.mode==="real"?"実AI接続 HOLD":"第"+s.step+"ターン："+phase[s.step-1];
 for(let i=1;i<=5;i++)q("t"+i).hidden=s.step!==i||s.paused||s.mode==="real";
 q("paused").hidden=!s.paused;
 q("held").hidden=s.mode!=="real";
 q("pause").disabled=s.paused||s.mode==="real";
 q("choices").replaceChildren();
 order.forEach(id=>{
   const b=document.createElement("button"); b.type="button"; b.id="choice-"+id; b.textContent="円グラフ"; b.setAttribute("aria-label","円グラフ、研究ID "+id); b.setAttribute("aria-pressed",String(s.pending===id));
   b.addEventListener("click",()=>{state=c.select(state,id);draw();q("choice-"+id).focus();});q("choices").append(b);
 });
 q("pending").textContent=s.pending?"選択中 ID="+s.pending+"（未確定）":"未選択";
 q("confirm").disabled=!s.pending;
 if(s.focus){
 q("accepted").textContent="隔離受信 ID="+s.focus+"｜順序="+c.IDS[s.focus].join("・");
 q("comparison").textContent=s.comparison?s.comparison.map((match,i)=>c.IDS[s.focus][i]+"："+(match?"条件内":"条件外")).join(" ／ "):"";
 }
 q("toReview").disabled=s.step!==3;
 q("decisions").replaceChildren();
 if(s.step===4&&!s.paused){
 for(let i=1;i<=14;i++){
  const row=document.createElement("div");row.className="decision";
  const label=document.createElement("label");label.htmlFor="item-"+i;label.textContent="研究項目 "+String(i).padStart(2,"0");
  const p=document.createElement("select");p.id="item-"+i;
  const labels={"":"未選択",approve:"承認",conditional:"条件付き",hold:"保留",reject:"却下"};
  for(const [k,v] of Object.entries(labels)){const o=document.createElement("option");o.value=k;o.textContent=v;if(!k)o.disabled=true;p.append(o);}
  const d=s.decisions.find(x=>x.id===i);p.value=d?.state??"";
  p.addEventListener("change",()=>{state=c.decide(state,i,p.value);saved=null;draw();(q("condition-"+i)||q("item-"+i)).focus()});
  row.append(label,p);
  if(d?.state==="conditional"){const l=document.createElement("label");l.htmlFor="condition-"+i;l.textContent="条件 "+i;const input=document.createElement("input");input.id=l.htmlFor;input.value=d.condition;input.maxLength=200;input.addEventListener("input",()=>{state=c.decide(state,i,"conditional",input.value);saved=null;drawDecisionStatus();});row.append(l,input);}
  q("decisions").append(row);
 }
 }
 drawDecisionStatus();
 q("result").textContent=s.result?"確定した配列（合成・外部実行なし）："+s.result.value.join("・")+"。次の提案："+(s.mode==="mock"?"誤ったIDの負対照を比べる。":s.mode==="rules"?"閾値を変えて再比較する。":"証跡を別担当と照合する。"):"";
 q("log").textContent=s.events.map(e=>e.number+". "+e.kind+(e.outcome?" / "+e.outcome:"")).join("\n")||"履歴なし";
}
function drawDecisionStatus(){
 const s=state, unanswered=Array.from({length:14},(_,i)=>i+1).filter(i=>!s.decisions.some(d=>d.id===i&&["approve","conditional"].includes(d.state)));
 q("decisionCount").textContent="承認・条件付き "+(14-unanswered.length)+"/14｜未承認 "+(unanswered.join("、")||"なし");
 q("finish").disabled=!s.preview;
 q("review").textContent=s.preview?JSON.stringify(s.preview.decisions,null,2):"未確定：操作を変更すると以前の確認票は失効します。";
}
function enter(next,message){state=next;draw();say(message);q("phase").focus();}
q("mode").addEventListener("change",()=>{state=c.initial(state.session,q("mode").value,state.generation+1);order=["a","b","c"];saved=null;oldEvent=null;draw();say("新しい世代で開始");});
action("reorder",()=>{order.push(order.shift());draw();say("並べ替え後も選択中IDは不変");});
action("cancel",()=>{state=c.cancel(state);draw();say("選択を取り消しました");});
action("confirm",()=>{oldEvent=c.event(state,state.pending);const n=c.localReceive(state,oldEvent);enter(n,n.events.at(-1).outcome);});
action("startInput",()=>{const value=q("threshold").value;const n=value===""?state:c.setInput(state,Number(value));if(n===state){say("条件には0〜100の整数を入力してください");return;}enter(n,"入力を保存しました");});
action("toReview",()=>enter(c.compare(state),"ローカルの承認工房です"));
action("approveAll",()=>{state=c.bulk(state,"approve");saved=null;draw();});
action("clearAll",()=>{state=c.bulk(state,"clear");saved=null;draw();});
action("preview",()=>{state=c.preview(state);saved=state.preview;drawDecisionStatus();say(saved?"確認票を更新":"選択なし、または条件の記入が必要");});
action("finish",()=>enter(c.finalize(state,saved),"ローカルのみ確定しました。実行権限は付与されません。"));
action("pause",()=>{state=c.pause(state);saved=null;draw();say("同じページ内で中断");q("resume").focus();});
action("resume",()=>enter(c.restart(state),"同じページ内で再開しました"));
action("record",()=>{q("transfer").value=JSON.stringify(c.receipt(state),null,2);say("原票をテキスト欄へ表示。コピーは手動です。");q("transfer").focus();q("transfer").select();});
action("inspect",()=>{try{q("inspected").textContent=JSON.stringify(c.readReceipt(q("transfer").value),null,2);say("履歴を読取り専用で表示。状態・権限は変更していません。");}catch(e){q("inspected").textContent="拒否：不正または上限超過のJSON";}});
action("diagnose",()=>{
 const s=state;
 const fault=q("fault").value;
 const original=c.event(s,s.pending??"a");
 const bad={label:{displayLabel:"円グラフ"},pending:{...original,confirmationStatus:"pending"},invalid:{...original,selectedId:"not-an-id"},duplicate:oldEvent??{...original,sequence:0},stale:{...original,generation:s.generation===1?2:s.generation-1},foreign:{...original,sessionId:"another-session"},order:{...original,sequence:original.sequence+2},values:{...original,value:[70,20,10]}}[fault];
 const n=c.localReceive(s,bad);
 if(n.step!==s.step||n.accepted.length!==s.accepted.length){say("異常対照は状態へ反映しません");return;}
 state=n;draw();say("合成対照："+n.events.at(-1).outcome);
});
draw();
})();
