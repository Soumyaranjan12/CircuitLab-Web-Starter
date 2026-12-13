const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const PROJECTS_KEY="circuitlab.projects";
const CODE_KEY="circuitlab.firmware";
const templates={
 uno:`// CircuitLab · Arduino Uno
const int LED_PIN = 13;
void setup() { pinMode(LED_PIN, OUTPUT); Serial.begin(9600); }
void loop() {
  digitalWrite(LED_PIN, HIGH); Serial.println("LED ON"); delay(500);
  digitalWrite(LED_PIN, LOW); Serial.println("LED OFF"); delay(500);
}`,
 esp32:`// CircuitLab · ESP32 DevKit
const int LED_PIN = 2;
void setup() { pinMode(LED_PIN, OUTPUT); Serial.begin(115200); }
void loop() { digitalWrite(LED_PIN, !digitalRead(LED_PIN)); delay(500); }`,
 pico:`// CircuitLab · Raspberry Pi Pico (Arduino core)
const int LED_PIN = LED_BUILTIN;
void setup() { pinMode(LED_PIN, OUTPUT); Serial.begin(115200); }
void loop() { digitalWrite(LED_PIN, HIGH); delay(500); digitalWrite(LED_PIN, LOW); delay(500); }`
};
function readProjects(){try{const p=JSON.parse(localStorage.getItem(PROJECTS_KEY)||"[]");return Array.isArray(p)?p:[]}catch{return[]}}
let projects=readProjects();
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function toast(message){const el=$("#toast");if(!el)return;el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2400);}
function persistProjects(){try{localStorage.setItem(PROJECTS_KEY,JSON.stringify(projects));}catch{toast("Browser storage is full or unavailable.");}renderProjects();}
function projectCard(p){const count=p.workspace?.nodes?.length||0;return `<article class="project panel"><div class="project-top"><div class="project-icon">⌁</div><span class="tag">${count} parts</span></div><h3>${esc(p.name||"Untitled circuit")}</h3><p>${esc(p.description||"Personal electronics project")}</p><div class="project-foot"><span>Updated ${p.updated?new Date(p.updated).toLocaleDateString():"—"}</span><span><button class="secondary" data-open-project="${esc(p.id)}" style="padding:3px 8px;font-size:10px">Open</button> <button class="secondary" data-delete-project="${esc(p.id)}" style="padding:3px 8px;font-size:10px">Delete</button></span></div></article>`;}
function renderProjects(){projects=readProjects();const recent=$("#recentProjects"),all=$("#allProjects"),count=$("#projectCount");if(count)count.textContent=projects.length;if(recent)recent.innerHTML=projects.length?projects.slice(0,3).map(projectCard).join(""):'<div class="empty">No projects yet. Create your first circuit to get started.</div>';if(all)all.innerHTML=projects.length?projects.map(projectCard).join(""):'<div class="empty">Your project space is clear. Create a project to begin.</div>';}
function navigate(view){if(view==="sandbox"){location.href="./sandbox.html";return;}const dashboard=$("#dashboard");$$(".workspace").forEach(el=>el.classList.remove("show"));if(view==="dashboard"){dashboard?.classList.remove("hide");}else{dashboard?.classList.add("hide");$("#"+view)?.classList.add("show");}$$(".nav button").forEach(b=>b.classList.toggle("active",b.dataset.view===view));const names={dashboard:"Overview",projects:"My projects",code:"Code editor",explore:"Components",learn:"Learn"};const crumb=$("#crumb");if(crumb)crumb.textContent=names[view]||"Overview";}
function createProject(){const name=prompt("Give your project a name");if(!name?.trim())return;const id=globalThis.crypto?.randomUUID?.()||"project-"+Date.now().toString(36);projects=readProjects();projects.unshift({id,name:name.trim(),description:"Personal electronics project",workspace:{nodes:[],wires:[],code:""},updated:new Date().toISOString()});persistProjects();location.href="./sandbox.html?project="+encodeURIComponent(id);}
function openProject(id){if(!projects.some(p=>p.id===id))return;location.href="./sandbox.html?project="+encodeURIComponent(id);}
document.addEventListener("click",e=>{const nav=e.target.closest("[data-view]");if(nav){navigate(nav.dataset.view);return;}const go=e.target.closest("[data-go]");if(go){navigate(go.dataset.go);return;}const open=e.target.closest("[data-open-project]");if(open){openProject(open.dataset.openProject);return;}const del=e.target.closest("[data-delete-project]");if(del){const p=projects.find(x=>x.id===del.dataset.deleteProject);if(!p)return;if(!confirm('Delete "'+(p.name||"Untitled circuit")+'"? This cannot be undone.'))return;projects=projects.filter(x=>x.id!==del.dataset.deleteProject);persistProjects();toast("Project deleted.");}});
$("#newProject")?.addEventListener("click",createProject);$("#newProject2")?.addEventListener("click",createProject);
$("#searchParts")?.addEventListener("input",e=>{const q=e.target.value.trim().toLowerCase();$("#componentGrid")?.querySelectorAll(".tool-card").forEach(card=>{card.hidden=!card.textContent.toLowerCase().includes(q);});});
const editor=$("#codeEditor");if(editor){editor.value=localStorage.getItem(CODE_KEY)||editor.value;editor.addEventListener("input",()=>{try{localStorage.setItem(CODE_KEY,editor.value);}catch{toast("Could not save firmware locally.");}});}
$("#clTemplate")?.addEventListener("click",()=>{const target=$("#clBoardTarget")?.value||"uno";if(editor.value.trim()&&!confirm("Replace the current sketch with the "+($("#clBoardTarget")?.selectedOptions[0]?.text||target)+" starter template?"))return;editor.value=templates[target]||templates.uno;editor.dispatchEvent(new Event("input"));toast("Starter template loaded.");});
$("#downloadCode")?.addEventListener("click",()=>{const blob=new Blob([editor?.value||""],{type:"text/plain"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="circuitlab-sketch.ino";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
$("#clSerialClear")?.addEventListener("click",()=>{$("#clSerialOutput").textContent="";});
let serialPort=null,reader=null,readTask=null;
function serialStatus(connected){$("#clSerialConnect").disabled=connected;$("#clSerialDisconnect").disabled=!connected;$("#clSerialInput").disabled=!connected;$("#clSerialSend").disabled=!connected;$("#clSerialStatus").textContent=connected?"Connected · "+$("#clBaud").value+" baud":"Not connected";}
function serialLog(s){const out=$("#clSerialOutput");if(!out)return;out.textContent=(out.textContent+s).slice(-40000);out.scrollTop=out.scrollHeight;}
async function readSerial(){const decoder=new TextDecoder();try{while(serialPort?.readable&&reader){const {value,done}=await reader.read();if(done)break;if(value)serialLog(decoder.decode(value,{stream:true}));}}catch(err){serialLog("\n[Read error] "+err.message+"\n");}finally{try{reader?.releaseLock();}catch{}reader=null;}}
async function connectSerial(){if(!("serial" in navigator)){toast("Web Serial requires a supported Chromium browser over HTTPS.");return;}try{serialPort=await navigator.serial.requestPort();await serialPort.open({baudRate:Number($("#clBaud").value)});reader=serialPort.readable.getReader();serialStatus(true);$("#clSerialOutput").textContent="Connected. Waiting for serial data…\n";readTask=readSerial();await readTask;}catch(err){toast("Serial connection failed: "+err.message);try{await serialPort?.close();}catch{}serialPort=null;serialStatus(false);}}
async function disconnectSerial(){if(!serialPort)return;const port=serialPort;try{await reader?.cancel();if(readTask)await readTask;await port.close();}catch(err){toast("Disconnect error: "+err.message);}serialPort=null;reader=null;readTask=null;serialStatus(false);serialLog("\n[Disconnected]\n");}
async function sendSerial(){if(!serialPort?.writable)return;const input=$("#clSerialInput"),writer=serialPort.writable.getWriter();try{await writer.write(new TextEncoder().encode(input.value+"\n"));serialLog("\n> "+input.value+"\n");input.value="";}catch(err){toast("Serial write failed: "+err.message);}finally{writer.releaseLock();}}
$("#clSerialConnect")?.addEventListener("click",connectSerial);$("#clSerialDisconnect")?.addEventListener("click",disconnectSerial);$("#clSerialSend")?.addEventListener("click",sendSerial);$("#clSerialInput")?.addEventListener("keydown",e=>{if(e.key==="Enter")sendSerial();});
renderProjects();window.addEventListener("storage",e=>{if(e.key===PROJECTS_KEY)renderProjects();});window.addEventListener("circuitlab:projects-updated",renderProjects);
