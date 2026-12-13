import { simulateDC, CircuitError } from "./simulator.js";
const $=s=>document.querySelector(s), board=$("#board"), key="circuitlab.workspace.v3";
const catalog=[
{name:"DC Source",type:"source",pins:["+","-"],value:5,group:"Power",desc:"Ideal DC voltage source; value in volts."},
{name:"Ground",type:"ground",pins:["GND"],value:"",group:"Power",desc:"Reference node for DC analysis."},
{name:"Resistor",type:"resistor",pins:["A","B"],value:1000,group:"Passive",desc:"Ohmic resistor; value in ohms."},
{name:"Switch",type:"switch",pins:["A","B"],value:"",group:"Input",desc:"Ideal open or closed switch."},
{name:"Capacitor",type:"capacitor",pins:["A","B"],value:0.0001,group:"Passive",desc:"Open circuit in DC steady-state analysis."},
{name:"LED",type:"led",pins:["A","K"],value:"",group:"Output",desc:"Reference symbol; nonlinear LED model not yet supported."},
{name:"Arduino Uno",type:"board",pins:["5V","GND"],value:"",group:"Boards",desc:"ATmega328P board reference."},
{name:"ESP32 DevKit",type:"board",pins:["3V3","GND"],value:"",group:"Boards",desc:"Wi-Fi and Bluetooth MCU reference."},
{name:"Push button",type:"switch",pins:["A","B"],value:"",group:"Input",desc:"Momentary switch represented as an ideal switch."},
{name:"Potentiometer",type:"resistor",pins:["A","B"],value:10000,group:"Input",desc:"Simplified as a variable resistor."},
{name:"Ultrasonic HC-SR04",type:"sensor",pins:["VCC","GND"],value:"",group:"Sensors",desc:"Distance sensor reference."},
{name:"Servo motor",type:"actuator",pins:["SIG","VCC","GND"],value:"",group:"Actuators",desc:"Servo reference; not electrically simulated."},
{name:"OLED display",type:"display",pins:["VCC","GND","SDA","SCL"],value:"",group:"Displays",desc:"I2C display reference."},
{name:"Buzzer",type:"output",pins:["+","-"],value:"",group:"Outputs",desc:"Buzzer reference."}
];
const def=n=>catalog.find(x=>x.name===n)||{name:n,type:"generic",pins:["A","B"],value:"",group:"Other",desc:"Not supported by DC analysis."};
const clone=x=>JSON.parse(JSON.stringify(x)), initial=()=>({nodes:[],wires:[],code:""});
function load(){try{const current=JSON.parse(localStorage.getItem(key));const legacy=current||JSON.parse(localStorage.getItem("circuitlab.workspace.v2")||"null");if(legacy&&Array.isArray(legacy.nodes)){const nodes=legacy.nodes.map(n=>{const d=def(n.name);return {...n,type:n.type||d.type,pins:Array.isArray(n.pins)?n.pins:d.pins};});const wires=(legacy.wires||[]).map(w=>w.from&&w.to?w:{id:crypto.randomUUID(),from:{componentId:w.a,pin:"1"},to:{componentId:w.b,pin:"0"}});return {nodes,wires,code:String(legacy.code||"")};}}catch(e){}return initial();}
let state=load(),selected=null,selectedWire=null,pending=null,drag=null,history=[],future=[],results=null;
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function note(s){const t=$("#toast");if(t){t.textContent=s;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2400);}}
function openWorkspaceDB(){return new Promise((resolve,reject)=>{if(!("indexedDB" in window))return reject(Error("IndexedDB unavailable"));const req=indexedDB.open("CircuitLabDB",1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains("workspace"))req.result.createObjectStore("workspace");};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
function saveDB(snapshot,savedAt){openWorkspaceDB().then(db=>{const tx=db.transaction("workspace","readwrite");tx.objectStore("workspace").put({state:snapshot,savedAt},"current");tx.oncomplete=()=>db.close();tx.onerror=()=>db.close();}).catch(()=>{});}
function save(){try{const stamp=Date.now();localStorage.setItem(key,JSON.stringify(state));localStorage.setItem(key+".savedAt",String(stamp));saveDB(clone(state),stamp);const a=$("#clAutosave");if(a)a.textContent="● Saved locally";}catch(e){const a=$("#clAutosave");if(a)a.textContent="Storage unavailable";}}
async function hydrateWorkspace(){try{const db=await openWorkspaceDB(),record=await new Promise((resolve,reject)=>{const req=db.transaction("workspace","readonly").objectStore("workspace").get("current");req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});db.close();const localStamp=Number(localStorage.getItem(key+".savedAt")||0);if(record?.state&&record.savedAt>localStamp){state=record.state;localStorage.setItem(key,JSON.stringify(state));localStorage.setItem(key+".savedAt",String(record.savedAt));$("#codeEditor").value=state.code??"";}}catch(e){}render();}
function mark(){history.push(clone(state));if(history.length>80)history.shift();future=[];}
function undo(){if(!history.length)return;future.push(clone(state));state=history.pop();selected=null;results=null;render();hydrateWorkspace();}
function redo(){if(!future.length)return;history.push(clone(state));state=future.pop();selected=null;results=null;save();render();}
function add(name){mark();const d=def(name),n={id:crypto.randomUUID(),name:name,type:d.type,pins:d.pins.slice(),value:d.value,x:25+Math.random()*35,y:18+Math.random()*55,closed:false};state.nodes.push(n);selected=n.id;results=null;save();render();note(name+" added.");}
function pinOffset(n,i){const count=def(n.name).pins.length;if(count===1)return{x:75,y:n.name==="Ground"?0:90};if(n.name==="Ultrasonic HC-SR04"||n.name==="OLED display")return{x:45+i*20,y:90};if(n.name==="Servo motor")return{x:60+i*15,y:90};if(count===2)return{x:i===0?0:150,y:45};const side=i%2===0?0:150,row=Math.floor(i/2);return{x:side,y:17+row*22};}
function pinPoint(n,i,rect){const o=pinOffset(n,i);return{x:rect.width*n.x/100+o.x,y:rect.height*n.y/100+o.y};}
function componentArt(n){
 const name=n.name,ink="#e7edf8",accent="#fa526b",green="#254c43";
 const svg=(body)=>'<svg viewBox="0 0 150 90" width="150" height="90" aria-hidden="true">'+body+'</svg>';
 if(name==="Resistor"||name==="Potentiometer")return svg('<path d="M0 45H19L27 30 39 60 51 30 63 60 75 30 87 60 99 30 111 60 123 30 131 45H150" fill="none" stroke="'+ink+'" stroke-width="3" stroke-linejoin="round"/>'+(name==="Potentiometer"?'<path d="M75 5V29l-7-8m7 8 7-8" stroke="'+accent+'" fill="none" stroke-width="2"/>':''));
 if(name==="Capacitor")return svg('<path d="M0 45H64M86 45H150M64 18V72M86 18V72" stroke="'+ink+'" stroke-width="3" fill="none"/>');
 if(name==="DC Source")return svg('<path d="M0 45H48M102 45H150" stroke="'+ink+'" stroke-width="3"/><circle cx="75" cy="45" r="27" fill="#171d28" stroke="'+accent+'" stroke-width="3"/><path d="M75 29V42M68.5 35.5H81.5M67 56H83" stroke="'+ink+'" stroke-width="2.5"/>');
 if(name==="Ground")return svg('<path d="M75 0V39M48 39H102M56 50H94M65 61H85" stroke="'+ink+'" stroke-width="3" fill="none"/>');
 if(name==="Switch"||name==="Push button")return svg('<path d="M0 55H43M107 55H150M43 55L99 22" stroke="'+ink+'" stroke-width="3" fill="none"/><circle cx="43" cy="55" r="5" fill="'+accent+'"/><circle cx="107" cy="55" r="5" fill="'+accent+'"/>'+(name==="Push button"?'<path d="M75 4V20M63 4H87" stroke="'+ink+'" stroke-width="3"/>':''));
 if(name==="LED"||name==="Diode")return svg('<path d="M0 45H48M102 45H150M48 20L48 70 99 45Z" fill="#26303d" stroke="'+ink+'" stroke-width="3"/><path d="M102 18V72" stroke="'+accent+'" stroke-width="3"/>'+(name==="LED"?'<path d="M79 17L91 5M89 5H91V13M94 29L106 17M104 17H106V25" stroke="'+accent+'" stroke-width="2" fill="none"/>':''));
 if(name.includes("Arduino")||name.includes("ESP32")||name.includes("Raspberry Pi"))return svg('<rect x="28" y="5" width="94" height="80" rx="9" fill="'+green+'" stroke="#5eaa8c" stroke-width="2"/><rect x="57" y="24" width="38" height="34" rx="3" fill="#111923" stroke="#8da3b8"/><path d="M65 31H87M65 38H87M65 45H87" stroke="#8295a8" stroke-width="2"/><rect x="62" y="7" width="26" height="11" rx="2" fill="#9ca8b8"/><circle cx="38" cy="15" r="3" fill="#d6c68a"/><circle cx="112" cy="15" r="3" fill="#d6c68a"/><path d="M31 18V72M119 18V72" stroke="#d8b86a" stroke-width="3" stroke-dasharray="4 4"/><path d="M15 22H28M15 34H28M15 46H28M15 58H28M122 22H135M122 34H135M122 46H135M122 58H135" stroke="#d8b86a" stroke-width="3"/>');
 if(name.includes("HC-SR04"))return svg('<rect x="15" y="14" width="120" height="62" rx="7" fill="'+green+'" stroke="#5eaa8c" stroke-width="2"/><circle cx="52" cy="43" r="20" fill="#c4cbd2" stroke="#758394" stroke-width="3"/><circle cx="98" cy="43" r="20" fill="#c4cbd2" stroke="#758394" stroke-width="3"/><circle cx="52" cy="43" r="14" fill="#27313d"/><circle cx="98" cy="43" r="14" fill="#27313d"/><path d="M28 76V86M45 76V86M62 76V86M79 76V86M96 76V86M113 76V86" stroke="#d8b86a" stroke-width="3"/>');
 if(name==="Servo motor")return svg('<rect x="35" y="19" width="80" height="57" rx="8" fill="#29313e" stroke="#7f8ca0" stroke-width="2"/><rect x="48" y="10" width="54" height="14" rx="5" fill="#c7ced8"/><circle cx="75" cy="17" r="7" fill="#8f9bad"/><path d="M75 17V2M66 2H84" stroke="'+ink+'" stroke-width="4" stroke-linecap="round"/><path d="M46 77V87M58 77V87M70 77V87" stroke="#d8b86a" stroke-width="3"/>');
 if(name==="OLED display"||name==="I²C LCD")return svg('<rect x="17" y="8" width="116" height="70" rx="7" fill="'+green+'" stroke="#5eaa8c" stroke-width="2"/><rect x="29" y="18" width="92" height="48" rx="3" fill="#08121b" stroke="#607080"/><path d="M38 29H65M38 38H92M38 47H78" stroke="#54b7a1" stroke-width="2"/>');
 if(name==="Buzzer")return svg('<path d="M0 45H42M108 45H150" stroke="'+ink+'" stroke-width="3"/><circle cx="75" cy="45" r="31" fill="#202733" stroke="'+ink+'" stroke-width="3"/><circle cx="75" cy="45" r="20" fill="#10151e" stroke="#68758a" stroke-width="2"/><circle cx="75" cy="45" r="5" fill="'+accent+'"/>');
 if(name==="Potentiometer")return svg('<circle cx="75" cy="45" r="27" fill="#202733" stroke="'+ink+'" stroke-width="3"/><path d="M75 45L94 26M75 0V18M0 45H48M102 45H150" stroke="'+accent+'" stroke-width="3" fill="none"/>');
 return svg('<rect x="24" y="12" width="102" height="66" rx="9" fill="#27303d" stroke="#9aa8bc" stroke-width="2"/><path d="M40 29H110M40 40H110M40 51H92" stroke="#718096" stroke-width="3"/>');
}
function renderWires(svg){svg.replaceChildren();const rect=board.getBoundingClientRect();state.wires.forEach(w=>{const a=state.nodes.find(n=>n.id===w.from.componentId),b=state.nodes.find(n=>n.id===w.to.componentId);if(!a||!b)return;const p=pinPoint(a,+w.from.pin,rect),q=pinPoint(b,+w.to.pin,rect),mid=(p.x+q.x)/2,path=document.createElementNS("http://www.w3.org/2000/svg","path");path.setAttribute("d","M"+p.x+" "+p.y+" H"+mid+" V"+q.y+" H"+q.x);path.setAttribute("fill","none");path.setAttribute("stroke",results?"#69d5a2":"#fa526b");path.setAttribute("stroke-width",selectedWire===w.id?"5":"3");path.style.pointerEvents="stroke";path.style.cursor="pointer";path.addEventListener("click",e=>{e.stopPropagation();selectedWire=w.id;selected=null;render();});path.setAttribute("stroke-linecap","round");path.setAttribute("stroke-linejoin","round");svg.append(path);});}
function pinClick(id,pin){if(!pending){pending={componentId:id,pin:String(pin)};note("Select the destination pin.");render();return;}const from=pending,to={componentId:id,pin:String(pin)};pending=null;selectedWire=null;if(from.componentId===to.componentId&&from.pin===to.pin){render();return;}mark();state.wires.push({id:crypto.randomUUID(),from:from,to:to});results=null;save();render();note("Pin-to-pin wire added.");}
function renderProperties(){const host=$("#clProps"),n=state.nodes.find(x=>x.id===selected),wire=state.wires.find(x=>x.id===selectedWire);if(wire){host.innerHTML='<b>Wire connection</b><p class="muted">Pin-to-pin connection selected.</p><p class="cl-wire-detail">'+esc(state.nodes.find(x=>x.id===wire.from.componentId)?.name||"Missing")+" · Pin "+esc(wire.from.pin)+" → "+esc(state.nodes.find(x=>x.id===wire.to.componentId)?.name||"Missing")+" · Pin "+esc(wire.to.pin)+'</p><button class="secondary" id="clDeleteWire">Delete wire</button>';$("#clDeleteWire").onclick=()=>{mark();state.wires=state.wires.filter(x=>x.id!==wire.id);selectedWire=null;results=null;save();render();};return;}if(!n){host.innerHTML='<p class="muted">Select a component to inspect it.</p>';return;}const d=def(n.name),links=state.wires.filter(w=>w.from.componentId===n.id||w.to.componentId===n.id);host.innerHTML='<b>'+esc(n.name)+'</b><p class="muted">'+esc(d.desc)+'</p><label class="cl-field">Value <input id="clValue" type="number" step="any" value="'+esc(n.value)+'" '+(["ground","switch","board","sensor","actuator","display","output","led"].includes(n.type)?"disabled":"")+'></label>'+(n.type==="switch"?'<label class="cl-field cl-check"><input id="clClosed" type="checkbox" '+(n.closed?"checked":"")+'> Switch closed</label>':"")+'<div class="cl-pin-list"><b>Pins</b>'+d.pins.map((p,i)=>'<div>'+esc(p)+' <span>'+links.filter(w=>(w.from.componentId===n.id&&w.from.pin===String(i))||(w.to.componentId===n.id&&w.to.pin===String(i))).length+' wires</span></div>').join("")+'</div><button class="secondary" id="clDeletePart">Delete component</button>';
const value=$("#clValue");if(value)value.onchange=()=>{const v=Number(value.value);if(!Number.isFinite(v)){note("Enter a valid value.");return;}mark();n.value=v;results=null;save();render();};const closed=$("#clClosed");if(closed)closed.onchange=()=>{mark();n.closed=closed.checked;results=null;save();render();};$("#clDeletePart").onclick=()=>{mark();state.nodes=state.nodes.filter(x=>x.id!==n.id);state.wires=state.wires.filter(w=>w.from.componentId!==n.id&&w.to.componentId!==n.id);selected=null;results=null;save();render();};}
function renderResults(){const host=$("#clResults");if(!results){host.innerHTML='<span class="muted">Run DC analysis to inspect branch currents.</span>';return;}host.innerHTML='<b>DC operating point</b><p class="muted">'+esc(results.message)+'</p>'+results.branches.map(b=>'<div class="cl-result-row"><span>'+esc(state.nodes.find(n=>n.id===b.componentId)?.name||b.componentId)+'</span><strong>'+((b.current||0)*1000).toFixed(3)+' mA</strong></div>').join("")+'<div class="cl-result-row"><span>Calculated pin voltages</span><strong>'+Object.keys(results.nodes).length+'</strong></div>';}
function render(){
 board.querySelectorAll(".placed,.wire-layer").forEach(x=>x.remove());
 const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.classList.add("wire-layer");svg.setAttribute("width","100%");svg.setAttribute("height","100%");svg.style.cssText="position:absolute;inset:0;pointer-events:none;z-index:1";board.prepend(svg);renderWires(svg);$("#boardHint").style.display=state.nodes.length?"none":"grid";
 state.nodes.forEach(n=>{
  const d=def(n.name),el=document.createElement("div");el.className="placed"+(selected===n.id?" selected":"");el.style.cssText="left:"+n.x+"%;top:"+n.y+"%;z-index:2";
  const label=document.createElement("div");label.className="cl-component-label";label.innerHTML="<b>"+esc(n.name)+"</b><span>"+esc(n.value!==""?n.value:d.group)+"</span>";
  const art=document.createElement("div");art.className="cl-component-art";art.innerHTML=componentArt(n);el.append(art,label);
  d.pins.forEach((p,i)=>{const pin=document.createElement("button");pin.type="button";pin.className="cl-pin";pin.title=p;pin.setAttribute("aria-label",n.name+" "+p);const xy=pinOffset(n,i);pin.style.cssText="left:"+xy.x+"px;top:"+xy.y+"px";if(pending&&pending.componentId===n.id&&pending.pin===String(i))pin.classList.add("pending");pin.onclick=e=>{e.stopPropagation();pinClick(n.id,i);};const pinLabel=document.createElement("span");pinLabel.className="cl-pin-label";pinLabel.textContent=p;pin.append(pinLabel);el.append(pin);});
  el.onpointerdown=e=>{if(e.target.closest(".cl-pin"))return;drag={id:n.id,x:e.clientX,y:e.clientY,ox:n.x,oy:n.y,moved:false,before:clone(state)};el.setPointerCapture(e.pointerId);};
  el.onpointermove=e=>{if(!drag||drag.id!==n.id)return;const r=board.getBoundingClientRect(),dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>3)drag.moved=true;n.x=Math.max(0,Math.min(100-150/r.width*100,Math.round((drag.ox+dx/r.width*100)*r.width/24)*24/r.width*100));n.y=Math.max(0,Math.min(100-112/r.height*100,Math.round((drag.oy+dy/r.height*100)*r.height/24)*24/r.height*100));el.style.left=n.x+"%";el.style.top=n.y+"%";renderWires(svg);};
  el.onpointerup=()=>{if(drag&&drag.id===n.id){if(drag.moved){history.push(drag.before);if(history.length>80)history.shift();future=[];save();}drag=null;}};
  el.onclick=()=>{if(!drag){selected=n.id;selectedWire=null;render();}};
  board.append(el);
 });
 renderProperties();renderResults();$("#clUndo").disabled=!history.length;$("#clRedo").disabled=!future.length;
}
function download(data,name,type){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function exportProject(){save();download(JSON.stringify({format:"circuitlab-project",version:3,project:state},null,2),"circuitlab-project.circuitlab","application/json");}
async function importProject(file){const d=JSON.parse(await file.text()),p=d.project||d;if(!Array.isArray(p.nodes)||!Array.isArray(p.wires))throw Error("Invalid CircuitLab project file.");for(const n of p.nodes)if(!n.id||!n.name||!Number.isFinite(+n.x)||!Number.isFinite(+n.y))throw Error("Invalid component in project.");for(const w of p.wires)if(!w.from?.componentId||!w.to?.componentId)throw Error("Invalid wire in project.");mark();state={nodes:p.nodes,wires:p.wires,code:String(p.code||"")};selected=null;results=null;$("#codeEditor").value=state.code;save();render();}
function simulate(){try{results=simulateDC({components:state.nodes.map(n=>({id:n.id,name:n.name,type:n.type,value:n.value,closed:n.closed,pins:n.pins})),wires:state.wires});render();note("DC operating point solved.");}catch(e){results=null;renderResults();note(e instanceof CircuitError?e.message:"Simulation failed: "+e.message);}}
const toolbar=document.createElement("div");toolbar.className="cl-toolbar";toolbar.innerHTML='<div class="cl-toolbar-left"><span class="cl-tool-label">CANVAS</span><button class="secondary" id="clSimulate">▶ Run DC analysis</button><button class="secondary" id="clExport">Export</button><button class="secondary" id="clImport">Import</button><button class="secondary" id="clUndo">↶ Undo</button><button class="secondary" id="clRedo">↷ Redo</button><input id="clFile" type="file" accept=".circuitlab,.json,application/json" hidden></div><span class="cl-autosave" id="clAutosave">● Saved locally</span>';
board.parentElement.insertBefore(toolbar,board);const panel=document.createElement("aside");panel.className="sidepanel cl-properties";panel.innerHTML='<h3>Properties</h3><div id="clProps"></div><div class="cl-results" id="clResults"></div>';$(".workspace-grid").append(panel);
const style=document.createElement("style");style.textContent='.cl-toolbar{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:0 0 10px}.cl-toolbar-left{display:flex;gap:6px;flex-wrap:wrap}.cl-toolbar .secondary{font-size:11px;padding:7px 9px}.cl-tool-label,.cl-autosave{font-size:10px;letter-spacing:.8px;color:#9299aa;align-self:center}.cl-autosave{color:#69d5a2}.workspace-grid{grid-template-columns:minmax(0,1fr) 210px 210px!important;align-items:start}.board{grid-column:1;grid-row:1}.workspace-grid>.sidepanel:not(.cl-properties){grid-column:2;grid-row:1}.cl-properties{grid-column:3;grid-row:1;margin:0}.placed{position:absolute;width:150px;height:90px;padding:0!important;min-width:0!important;background:transparent!important;border:0!important;border-radius:0!important;box-shadow:none!important;touch-action:none;cursor:grab}.placed.selected .cl-component-art{filter:drop-shadow(0 0 5px #fa526b99)}.cl-component-art{width:150px;height:90px;overflow:visible}.cl-component-label{position:absolute;left:50%;top:91px;transform:translateX(-50%);white-space:nowrap;text-align:center;font-size:10px;pointer-events:none;color:#dbe2ef}.cl-component-label b{display:block;color:#ff8595;font-size:10px}.cl-component-label span{color:#9299aa;font-size:9px}.cl-pin{position:absolute;width:10px;height:10px;border:2px solid #d5dbe7;background:#141923;border-radius:50%;padding:0;transform:translate(-50%,-50%);cursor:crosshair;z-index:4}.cl-pin:hover,.cl-pin.pending{background:#fa526b;border-color:white;box-shadow:0 0 0 4px #fa526b44}.cl-pin-label{position:absolute;left:50%;top:-17px;transform:translateX(-50%);font-size:8px;color:#c3cad7;white-space:nowrap;pointer-events:none}.cl-pin:nth-of-type(odd) .cl-pin-label{top:10px}.cl-field{display:block;font-size:11px;margin:12px 0}.cl-field input[type=number]{width:100%;margin-top:5px;padding:8px;border-radius:7px;background:#0d1016;color:white;border:1px solid #303746}.cl-check{display:flex;gap:8px;align-items:center}.cl-pin-list{margin:14px 0;font-size:11px}.cl-pin-list div,.cl-result-row{display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #292d38}.cl-pin-list span{color:#9299aa}.cl-wire-detail{font-size:10px;line-height:1.7;color:#bfc8d8;overflow-wrap:anywhere}.cl-results{border-top:1px solid #292d38;margin-top:14px;padding-top:12px;font-size:11px}.cl-result-row strong{color:#69d5a2}.parts .part{display:flex;align-items:center;gap:8px;padding:6px 7px}.cl-part-preview{width:66px;height:40px;flex:0 0 66px;overflow:hidden;display:grid;place-items:center}.cl-part-preview svg{width:66px;height:40px}.cl-part-copy{display:grid;gap:2px;flex:1;min-width:0}.cl-part-copy b{font-size:10px;color:#e5e9f1}.cl-part-copy small{font-size:9px;color:#9299aa}.cl-library-part .tag{margin-left:auto;padding:2px 6px}@media(max-width:1100px){.workspace-grid{grid-template-columns:1fr 1fr!important}.board{grid-column:1/-1;grid-row:1}.workspace-grid>.sidepanel:not(.cl-properties){grid-column:1;grid-row:2}.cl-properties{grid-column:2;grid-row:2}}@media(max-width:650px){.workspace-grid{grid-template-columns:1fr!important}.workspace-grid>.sidepanel:not(.cl-properties),.cl-properties{grid-column:1;grid-row:auto}.board{grid-column:1}.cl-toolbar-left{width:100%}}';document.head.append(style);
$("#palette").innerHTML=catalog.map(d=>'<button class="part cl-library-part" data-part="'+esc(d.name)+'"><span class="cl-part-preview">'+componentArt(d)+'</span><span class="cl-part-copy"><b>'+esc(d.name)+'</b><small>'+esc(d.group)+'</small></span><span class="tag">＋</span></button>').join("");
$("#palette").onclick=null;$("#palette").addEventListener("click",e=>{const b=e.target.closest("[data-part]");if(b)add(b.dataset.part);});
$("#clSimulate").onclick=simulate;$("#clExport").onclick=exportProject;$("#clImport").onclick=()=>$("#clFile").click();$("#clFile").onchange=async e=>{try{if(e.target.files[0]){await importProject(e.target.files[0]);note("Project imported.");}}catch(err){note("Import failed: "+err.message);}e.target.value="";};
$("#clUndo").onclick=undo;$("#clRedo").onclick=redo;$("#clearBoard").onclick=()=>{if(!state.nodes.length)return;mark();state=initial();selected=null;results=null;save();render();note("Canvas cleared.");};

// Firmware templates and optional browser-native serial connectivity.
const firmwareTemplates={
 uno:`// CircuitLab · Arduino Uno
const int LED_PIN = 13;
void setup() {
  pinMode(LED_PIN, OUTPUT);
  Serial.begin(9600);
}
void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println("LED ON");
  delay(500);
  digitalWrite(LED_PIN, LOW);
  Serial.println("LED OFF");
  delay(500);
}`,
 esp32:`// CircuitLab · ESP32 DevKit
const int LED_PIN = 2;
void setup() {
  pinMode(LED_PIN, OUTPUT);
  Serial.begin(115200);
}
void loop() {
  digitalWrite(LED_PIN, !digitalRead(LED_PIN));
  Serial.println("ESP32 heartbeat");
  delay(500);
}`,
 pico:`// CircuitLab · Raspberry Pi Pico (Arduino core)
const int LED_PIN = LED_BUILTIN;
void setup() {
  pinMode(LED_PIN, OUTPUT);
  Serial.begin(115200);
}
void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println("Pico heartbeat");
  delay(500);
  digitalWrite(LED_PIN, LOW);
  delay(500);
}`
};
let serialPort=null,serialReader=null,serialReadTask=null;
function serialLog(value){const out=$("#clSerialOutput");if(!out)return;out.textContent=(out.textContent+value).slice(-40000);out.scrollTop=out.scrollHeight;}
function serialUi(connected){$("#clSerialConnect").disabled=connected;$("#clSerialDisconnect").disabled=!connected;$("#clSerialInput").disabled=!connected;$("#clSerialSend").disabled=!connected;$("#clSerialStatus").textContent=connected?"Connected · "+$("#clBaud").value+" baud":"Not connected";}
async function readSerial(){const decoder=new TextDecoder();try{while(serialPort?.readable&&serialReader){const {value,done}=await serialReader.read();if(done)break;if(value)serialLog(decoder.decode(value,{stream:true}));}}catch(e){if(serialPort)serialLog("\\n[Serial read error] "+e.message+"\\n");}finally{try{serialReader?.releaseLock();}catch(e){}serialReader=null;}}
async function connectSerial(){if(!("serial" in navigator)){note("Web Serial is unavailable. Use a Chromium browser over HTTPS.");return;}try{serialPort=await navigator.serial.requestPort();await serialPort.open({baudRate:Number($("#clBaud").value)});serialReader=serialPort.readable.getReader();serialUi(true);$("#clSerialOutput").textContent="Connected. Waiting for serial data…\\n";serialReadTask=readSerial();await serialReadTask;}catch(e){note("Serial connection failed: "+e.message);if(serialPort){try{await serialPort.close();}catch(_){}}serialPort=null;serialUi(false);}}
async function disconnectSerial(){if(!serialPort)return;const port=serialPort;try{await serialReader?.cancel();if(serialReadTask)await serialReadTask;await port.close();}catch(e){note("Serial disconnect: "+e.message);}serialPort=null;serialReader=null;serialReadTask=null;serialUi(false);serialLog("\\n[Disconnected]\\n");}
async function sendSerial(){if(!serialPort?.writable)return;const input=$("#clSerialInput"),writer=serialPort.writable.getWriter();try{await writer.write(new TextEncoder().encode(input.value+"\\n"));serialLog("\\n> "+input.value+"\\n");input.value="";}catch(e){note("Serial write failed: "+e.message);}finally{writer.releaseLock();}}
$("#clTemplate").onclick=()=>{const target=$("#clBoardTarget").value;if($("#codeEditor").value.trim()&&!confirm("Replace the current sketch with the "+$("#clBoardTarget").selectedOptions[0].text+" starter template?"))return;$("#codeEditor").value=firmwareTemplates[target];state.code=$("#codeEditor").value;save();note("Starter template loaded.");};
$("#clSerialConnect").onclick=connectSerial;$("#clSerialDisconnect").onclick=disconnectSerial;$("#clSerialSend").onclick=sendSerial;$("#clSerialInput").onkeydown=e=>{if(e.key==="Enter")sendSerial();};$("#clSerialClear").onclick=()=>{$("#clSerialOutput").textContent="";};

$("#codeEditor").value=state.code||$("#codeEditor").value;$("#codeEditor").addEventListener("input",()=>{state.code=$("#codeEditor").value;save();});
document.addEventListener("keydown",e=>{if((e.key==="Delete"||e.key==="Backspace")&&!["INPUT","TEXTAREA"].includes(document.activeElement?.tagName)){if(selectedWire){mark();state.wires=state.wires.filter(w=>w.id!==selectedWire);selectedWire=null;results=null;save();render();}else if(selected){mark();state.wires=state.wires.filter(w=>w.from.componentId!==selected&&w.to.componentId!==selected);state.nodes=state.nodes.filter(n=>n.id!==selected);selected=null;results=null;save();render();}return;}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="z"){e.preventDefault();e.shiftKey?redo():undo();}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="y"){e.preventDefault();redo();}});
render();hydrateWorkspace();
