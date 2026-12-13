import {lessons} from "./components.js";
const host=document.querySelector("#learnContent");
if(host){
 const KEY="circuitlab.tutorialProgress.v1";
 const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||"{}")}catch{return{}}};
 let progress=read(),active=-1,step=0,quizPassed=false,feedback="";
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const norm=v=>String(v??"").toLowerCase().replace(/[ΩΩ]/g,"ohm").replace(/[^a-z0-9.]/g,"");
 const accepted=l=>{const a=String(l.answer||"").split("(")[0].trim();return [a,l.answer].map(norm).filter(Boolean)};
 const stepsFor=l=>[
  {kind:"orientation",title:"What you will learn",body:l.summary},
  ...l.body.map((body,i)=>({kind:"concept",title:"Concept "+(i+1),body})),
  {kind:"example",title:"Worked example",body:l.example},
  {kind:"practice",title:"Knowledge check",body:l.quiz}
 ];
 const isDone=i=>!!progress[i]?.done;
 const completed=()=>lessons.filter((_,i)=>isDone(i)).length;
 function save(){localStorage.setItem(KEY,JSON.stringify(progress));}
 function frame(){
  const pct=Math.round(completed()/lessons.length*100);
  host.innerHTML=`<div class="tut-head"><div><div class="kicker">CIRCUITLAB ACADEMY</div><h2>Learn by building, one step at a time.</h2><p>Guided lessons with explanations, worked examples, checkpoints and saved progress.</p></div><div class="tut-progress"><b>${completed()} / ${lessons.length}</b><span>lessons completed</span><div class="tut-track"><i style="width:${pct}%"></i></div></div></div>
  <div class="tut-toolbar"><span>YOUR LEARNING PATH</span><span>${pct}% complete</span></div>
  <div class="tut-list">${lessons.map((l,i)=>`<article class="tut-card ${active===i?"selected":""}"><div class="tut-number">${isDone(i)?"✓":String(i+1).padStart(2,"0")}</div><div class="tut-card-main"><div class="tut-meta">${esc(l.level)} <span>·</span> ${esc(l.time)}</div><h3>${esc(l.title)}</h3><p>${esc(l.summary)}</p></div><button class="primary tut-start" data-start="${i}">${isDone(i)?"Review lesson":"Start lesson"} <span>→</span></button></article>`).join("")}</div>`;
  host.querySelectorAll("[data-start]").forEach(b=>b.addEventListener("click",()=>open(Number(b.dataset.start),0)));
 }
 function open(i,s){
  active=i;step=s;quizPassed=!!progress[i]?.quizPassed;feedback="";renderLesson();
 }
 function renderLesson(){
  const l=lessons[active],items=stepsFor(l),current=items[step],done=progress[active]?.steps||[];
  const final=step===items.length-1;
  host.innerHTML=`<div class="tut-backrow"><button class="secondary" id="tutBackToPath">← All lessons</button><span>LESSON ${String(active+1).padStart(2,"0")} / ${String(lessons.length).padStart(2,"0")}</span></div>
   <div class="tut-lesson-head"><div><div class="tut-meta">${esc(l.level)} · ${esc(l.time)}</div><h2>${esc(l.title)}</h2><p>${esc(l.summary)}</p></div><span class="tut-complete-pill">${isDone(active)?"✓ Completed":"IN PROGRESS"}</span></div>
   <div class="tut-step-layout"><aside class="tut-step-nav"><div class="tut-step-caption">LESSON STEPS</div>${items.map((x,i)=>`<button class="tut-step-link ${i===step?"current":""} ${done.includes(i)?"passed":""}" data-step="${i}"><span>${done.includes(i)?"✓":String(i+1).padStart(2,"0")}</span><b>${esc(x.title)}</b></button>`).join("")}</aside>
   <section class="tut-step-panel"><div class="tut-step-top"><span>STEP ${step+1} OF ${items.length}</span><span>${Math.round((step+1)/items.length*100)}%</span></div><div class="tut-track"><i style="width:${(step+1)/items.length*100}%"></i></div>
    <div class="tut-step-content"><div class="tut-step-kind">${current.kind==="example"?"FOLLOW ALONG":current.kind==="practice"?"YOUR TURN":current.kind==="orientation"?"LEARNING OBJECTIVE":"LEARN THE CONCEPT"}</div><h3>${esc(current.title)}</h3><p>${esc(current.body)}</p>
    ${current.kind==="example"?`<div class="tut-example"><b>WORKED EXAMPLE</b><p>${esc(current.body)}</p><button class="secondary" id="tutExplain">Show why this works</button><div class="tut-explain" id="tutExplainBody" hidden>${esc(l.why)}</div></div>`:""}
    ${final?`<div class="tut-check"><label for="tutAnswer">Write your answer</label><p>${esc(l.quiz)}</p><input id="tutAnswer" placeholder="Type your answer…" autocomplete="off"><div class="tut-actions"><button class="primary" id="tutCheck">Check answer</button><button class="secondary" id="tutHint">Reveal solution</button></div><div class="tut-feedback" id="tutFeedback" aria-live="polite">${esc(feedback)}</div></div>`: ""}
    </div><div class="tut-step-footer"><button class="secondary" id="tutPrev" ${step===0?"disabled":""}>← Previous</button><div><span>${done.includes(step)?"Step completed":"Work through this step before continuing"}</span><button class="primary" id="tutNext" ${final&&!isDone(active)&&!quizPassed?"disabled":""}>${final?(isDone(active)?"Back to lessons":"Finish lesson"):"I understand · Next →"}</button></div></div>
   </section></div>`;
  host.querySelector("#tutBackToPath").onclick=frame;
  host.querySelectorAll("[data-step]").forEach(b=>b.onclick=()=>open(active,Number(b.dataset.step)));
  host.querySelector("#tutPrev").onclick=()=>open(active,Math.max(0,step-1));
  host.querySelector("#tutNext").onclick=()=>{
   if(final){if(!isDone(active)){progress[active]={done:true,steps:items.map((_,i)=>i),completedAt:new Date().toISOString()};save();}frame();return;}
   const list=progress[active]?.steps||[];if(!list.includes(step))list.push(step);progress[active]={...(progress[active]||{}),steps:list};save();open(active,step+1);
  };
  host.querySelector("#tutExplain")?.addEventListener("click",()=>{const x=host.querySelector("#tutExplainBody");x.hidden=!x.hidden;});
  host.querySelector("#tutCheck")?.addEventListener("click",()=>{
   const val=norm(host.querySelector("#tutAnswer").value),ok=accepted(l).some(a=>val===a)|| (val&&norm(l.answer).includes(val)&&val.length>2);
   const box=host.querySelector("#tutFeedback");box.className="tut-feedback "+(ok?"good":"try");box.textContent=ok?"That matches the expected answer. "+l.why:"Not quite. Revisit the worked example and check the units or key relationship, then try again.";
   if(ok){quizPassed=true;const list=progress[active]?.steps||[];if(!list.includes(step))list.push(step);progress[active]={...(progress[active]||{}),steps:list,quizPassed:true};save();host.querySelector("#tutNext").disabled=false;}
  });
  host.querySelector("#tutHint")?.addEventListener("click",()=>{const box=host.querySelector("#tutFeedback");box.className="tut-feedback";box.textContent="Solution: "+l.answer+". "+l.why;});
  host.querySelector("#tutAnswer")?.addEventListener("keydown",e=>{if(e.key==="Enter")host.querySelector("#tutCheck").click();});
 }
 const style=document.createElement("style");
 style.textContent=`
 #learnContent{max-width:1120px}.tut-head{display:flex;justify-content:space-between;gap:24px;align-items:center;padding:22px 0 28px}.tut-head h2{font-size:25px;margin:7px 0}.tut-head p,.tut-lesson-head p{color:var(--muted);margin:0}.tut-progress{min-width:180px;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:13px}.tut-progress b{font-size:20px}.tut-progress span{display:block;color:var(--muted);font-size:11px;margin:3px 0 10px}.tut-track{height:5px;background:#2a303c;border-radius:9px;overflow:hidden}.tut-track i{display:block;height:100%;background:var(--red);border-radius:9px}.tut-toolbar{display:flex;justify-content:space-between;color:var(--muted);font-size:10px;letter-spacing:1px;margin:8px 0 12px}.tut-list{display:grid;gap:10px}.tut-card{display:flex;align-items:center;gap:15px;padding:16px;background:var(--panel);border:1px solid var(--line);border-radius:12px}.tut-card.selected{border-color:#854252}.tut-number{width:38px;height:38px;flex:none;border-radius:10px;background:#291922;color:#ff8294;display:grid;place-items:center;font-weight:800}.tut-card-main{flex:1;min-width:0}.tut-meta{font-size:10px;color:#e18b9b;text-transform:uppercase;letter-spacing:.7px}.tut-meta span{color:var(--muted);padding:0 4px}.tut-card h3{margin:5px 0;font-size:15px}.tut-card p{margin:0;color:var(--muted);font-size:12px}.tut-start{white-space:nowrap}.tut-backrow{display:flex;justify-content:space-between;align-items:center;margin:5px 0 18px;color:var(--muted);font-size:10px;letter-spacing:1px}.tut-lesson-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:22px}.tut-lesson-head h2{font-size:25px;margin:6px 0}.tut-complete-pill{font-size:10px;color:#91d7ae;border:1px solid #315c45;padding:7px 10px;border-radius:20px}.tut-step-layout{display:grid;grid-template-columns:230px minmax(0,1fr);gap:14px;align-items:start}.tut-step-nav,.tut-step-panel{background:var(--panel);border:1px solid var(--line);border-radius:13px}.tut-step-nav{padding:12px;position:sticky;top:15px}.tut-step-caption{font-size:10px;color:var(--muted);letter-spacing:1px;padding:5px 7px 10px}.tut-step-link{width:100%;display:flex;gap:9px;align-items:center;text-align:left;padding:10px 8px;border:0;border-radius:8px;background:transparent;color:#bfc6d4;font-size:11px}.tut-step-link span{width:23px;height:23px;border-radius:7px;display:grid;place-items:center;background:#242a35;color:#aab4c5;flex:none}.tut-step-link.current{background:#2b1b23;color:white}.tut-step-link.current span{background:#733443;color:white}.tut-step-link.passed span{color:#8fdbad}.tut-step-panel{padding:22px;min-width:0}.tut-step-top{display:flex;justify-content:space-between;font-size:10px;color:var(--muted);margin-bottom:9px}.tut-step-content{padding:28px 4px 34px;max-width:760px;min-height:270px}.tut-step-kind{font-size:10px;color:#ef8295;letter-spacing:1px;font-weight:700}.tut-step-content h3{font-size:22px;margin:8px 0 16px}.tut-step-content>p{font-size:15px;line-height:1.85;color:#d5dbe7;white-space:pre-line}.tut-example,.tut-check{margin-top:22px;background:#171c26;border:1px solid var(--line);border-radius:10px;padding:16px}.tut-example>b{font-size:10px;color:#ef8295;letter-spacing:1px}.tut-example p,.tut-check p{line-height:1.7;color:#d7deea}.tut-explain{margin-top:10px;color:#aab6c8;line-height:1.6}.tut-check label{font-size:12px;font-weight:700}.tut-check input{display:block;width:100%;max-width:460px;margin:12px 0;padding:12px;background:#0d1118;border:1px solid #3a4352;border-radius:8px;color:white}.tut-actions{display:flex;gap:8px;flex-wrap:wrap}.tut-feedback{margin-top:12px;color:#b7c1d0;font-size:12px;line-height:1.6}.tut-feedback.good{color:#8fe0aa}.tut-feedback.try{color:#f1a0a8}.tut-step-footer{display:flex;justify-content:space-between;gap:12px;border-top:1px solid var(--line);padding-top:16px;align-items:center}.tut-step-footer>div{display:flex;align-items:center;gap:12px}.tut-step-footer span{font-size:10px;color:var(--muted)}.tut-step-footer button:disabled{opacity:.4;cursor:not-allowed}@media(max-width:760px){.tut-head{align-items:stretch;flex-direction:column}.tut-progress{max-width:none}.tut-card{align-items:flex-start;flex-wrap:wrap}.tut-start{margin-left:53px}.tut-step-layout{grid-template-columns:1fr}.tut-step-nav{position:static;display:flex;overflow:auto;gap:4px}.tut-step-caption{display:none}.tut-step-link{min-width:145px}.tut-step-footer{align-items:flex-start}.tut-step-footer>div{align-items:flex-end;flex-direction:column}.tut-step-content{padding:22px 0}}`;
 document.head.append(style);
 frame();
}
