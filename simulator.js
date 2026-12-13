/**
 * CircuitLab DC operating-point solver (modified nodal analysis).
 * Electrically modeled: resistor, DC source, switch, capacitor (DC open), ground.
 * Reference-only parts are ignored until wired; wiring one into the analyzed circuit
 * produces an explicit unsupported-model error instead of a misleading result.
 */
export class CircuitError extends Error {
  constructor(message, code="INVALID_CIRCUIT"){super(message);this.name="CircuitError";this.code=code;}
}
const pinKey=(id,pin)=>id+":"+pin;
class UnionFind{
  constructor(items){this.parent=new Map(items.map(x=>[x,x]));}
  find(x){const p=this.parent.get(x);if(p!==x)this.parent.set(x,this.find(p));return this.parent.get(x);}
  join(a,b){const x=this.find(a),y=this.find(b);if(x!==y)this.parent.set(y,x);}
}
function solveLinear(A,b){
  const n=b.length,m=A.map((row,i)=>[...row,b[i]]);
  for(let c=0;c<n;c++){
    let pivot=c;for(let r=c+1;r<n;r++)if(Math.abs(m[r][c])>Math.abs(m[pivot][c]))pivot=r;
    if(Math.abs(m[pivot][c])<1e-12)throw new CircuitError("Circuit is floating, shorted, or has no unique DC solution.","SINGULAR_MATRIX");
    [m[c],m[pivot]]=[m[pivot],m[c]];
    const d=m[c][c];for(let j=c;j<=n;j++)m[c][j]/=d;
    for(let r=0;r<n;r++){if(r===c)continue;const f=m[r][c];if(!f)continue;for(let j=c;j<=n;j++)m[r][j]-=f*m[c][j];}
  }
  return m.map(row=>row[n]);
}
export function simulateDC({components=[],wires=[]}={}){
  if(!Array.isArray(components)||!Array.isArray(wires))throw new CircuitError("Invalid circuit document.");
  const byId=new Map(components.map(c=>[c.id,c]));
  if(byId.size!==components.length||components.some(c=>!c.id))throw new CircuitError("Component IDs must be unique.");
  const pinCount=c=>Array.isArray(c.pins)&&c.pins.length?c.pins.length:(String(c.type).toLowerCase()==="ground"?1:2);
  const allPins=components.flatMap(c=>Array.from({length:pinCount(c)},(_,i)=>pinKey(c.id,String(i))));
  const uf=new UnionFind(allPins),connected=new Set();
  for(const w of wires){
    const a=pinKey(w.from?.componentId,String(w.from?.pin)),b=pinKey(w.to?.componentId,String(w.to?.pin));
    if(!uf.parent.has(a)||!uf.parent.has(b))throw new CircuitError("A wire references a missing component pin.","DANGLING_WIRE");
    uf.join(a,b);connected.add(a);connected.add(b);
  }
  const electrical=new Set(["resistor","source","switch","capacitor","ground"]);
  const active=components.filter(c=>{
    const type=String(c.type).toLowerCase();
    if(type==="ground")return true;
    const wired=Array.from({length:pinCount(c)},(_,i)=>connected.has(pinKey(c.id,String(i)))).some(Boolean);
    if(!wired)return false;
    if(!electrical.has(type))throw new CircuitError("No DC electrical model is available for "+c.name+". It remains a visual/reference component.","UNSUPPORTED_COMPONENT");
    return true;
  });
  const grounds=active.filter(c=>String(c.type).toLowerCase()==="ground");
  if(!grounds.length)throw new CircuitError("Add a ground symbol and connect it to the circuit before running DC simulation.","NO_GROUND");
  const ground=uf.find(pinKey(grounds[0].id,"0"));
  const roots=[...new Set(active.flatMap(c=>Array.from({length:pinCount(c)},(_,i)=>uf.find(pinKey(c.id,String(i))))))].filter(r=>r!==ground);
  const sources=active.filter(c=>String(c.type).toLowerCase()==="source");
  const size=roots.length+sources.length;
  if(!size)return {nodes:{},branches:[],message:"Ground-only circuit."};
  const A=Array.from({length:size},()=>Array(size).fill(0)),z=Array(size).fill(0),index=new Map(roots.map((r,i)=>[r,i]));
  const node=(c,p)=>uf.find(pinKey(c.id,String(p)));
  const stamp=(a,b,g)=>{const i=index.get(a),j=index.get(b);if(i!==undefined)A[i][i]+=g;if(j!==undefined)A[j][j]+=g;if(i!==undefined&&j!==undefined){A[i][j]-=g;A[j][i]-=g;}};
  const branches=[];
  active.forEach(c=>{
    const type=String(c.type).toLowerCase(),a=node(c,0),b=pinCount(c)>1?node(c,1):ground;
    if(type==="resistor"){
      const r=Number(c.value??220);if(!Number.isFinite(r)||r<=0)throw new CircuitError("Resistor values must be greater than zero ohms.");
      stamp(a,b,1/r);branches.push({componentId:c.id,type,current:0,voltage:0,resistance:r});
    }else if(type==="switch"){
      if(c.closed)stamp(a,b,1e6);branches.push({componentId:c.id,type,current:0,voltage:0,open:!c.closed});
    }else if(type==="source"){
      const v=Number(c.value??5);if(!Number.isFinite(v))throw new CircuitError("Voltage source must have a numeric voltage.");
      const k=roots.length+sources.findIndex(s=>s.id===c.id),i=index.get(a),j=index.get(b);
      if(i!==undefined){A[i][k]+=1;A[k][i]+=1;}if(j!==undefined){A[j][k]-=1;A[k][j]-=1;}z[k]=v;
      branches.push({componentId:c.id,type,current:0,voltage:v});
    }else if(type==="capacitor")branches.push({componentId:c.id,type,current:0,voltage:0,dcOpen:true});
  });
  const x=solveLinear(A,z),voltages={};roots.forEach((r,i)=>voltages[r]=x[i]);
  const voltageOf=root=>root===ground?0:(voltages[root]??0),pinVoltages={};
  active.forEach(c=>{for(let p=0;p<pinCount(c);p++)pinVoltages[pinKey(c.id,String(p))]=voltageOf(node(c,p));});
  branches.forEach(br=>{
    const c=byId.get(br.componentId),va=pinVoltages[pinKey(c.id,"0")]??0,vb=pinVoltages[pinKey(c.id,"1")]??0;
    br.voltage=va-vb;
    if(br.type==="resistor")br.current=br.voltage/br.resistance;
    if(br.type==="source")br.current=x[roots.length+sources.findIndex(s=>s.id===c.id)];
    if(br.type==="switch"&&c.closed)br.current=br.voltage*1e6;
  });
  return {nodes:pinVoltages,branches,ground:grounds[0].id,message:"DC operating point solved."};
}

/**
 * Backward-Euler transient analysis for linear R-C networks with ideal DC sources.
 * This is intentionally a bounded educational transient solver, not a SPICE replacement.
 */
export function simulateTransient({components=[],wires=[],timeStep=0.001,duration=1}={}){
 if(!Array.isArray(components)||!Array.isArray(wires))throw new CircuitError("Invalid circuit document.");
 const dt=Number(timeStep),total=Number(duration);
 if(!Number.isFinite(dt)||dt<=0||!Number.isFinite(total)||total<=0)throw new CircuitError("Transient time step and duration must be positive.");
 const steps=Math.ceil(total/dt);if(steps>5000)throw new CircuitError("Transient analysis is limited to 5,000 steps. Increase the time step or shorten the duration.","STEP_LIMIT");
 const byId=new Map(components.map(c=>[c.id,c]));
 if(byId.size!==components.length||components.some(c=>!c.id))throw new CircuitError("Component IDs must be unique.");
 const pinCount=c=>Array.isArray(c.pins)&&c.pins.length?c.pins.length:(String(c.type).toLowerCase()==="ground"?1:2);
 const allPins=components.flatMap(c=>Array.from({length:pinCount(c)},(_,i)=>pinKey(c.id,String(i))));
 const uf=new UnionFind(allPins),connected=new Set();
 for(const w of wires){const a=pinKey(w.from?.componentId,String(w.from?.pin)),b=pinKey(w.to?.componentId,String(w.to?.pin));if(!uf.parent.has(a)||!uf.parent.has(b))throw new CircuitError("A wire references a missing component pin.","DANGLING_WIRE");uf.join(a,b);connected.add(a);connected.add(b);}
 const supported=new Set(["resistor","source","switch","capacitor","ground"]);
 const active=components.filter(c=>{const type=String(c.type).toLowerCase();if(type==="ground")return true;const wired=Array.from({length:pinCount(c)},(_,i)=>connected.has(pinKey(c.id,String(i)))).some(Boolean);if(!wired)return false;if(!supported.has(type))throw new CircuitError("No transient electrical model is available for "+c.name+".","UNSUPPORTED_COMPONENT");return true;});
 for(const c of active){const type=String(c.type).toLowerCase();if(type!=="ground")for(let p=0;p<Math.min(2,pinCount(c));p++)if(!connected.has(pinKey(c.id,String(p))))throw new CircuitError(c.name+" has an unconnected pin "+p+".","UNCONNECTED_PIN");}
 const grounds=active.filter(c=>String(c.type).toLowerCase()==="ground");if(!grounds.length)throw new CircuitError("Add a ground symbol and connect it to the circuit before transient analysis.","NO_GROUND");
 const ground=uf.find(pinKey(grounds[0].id,"0")),roots=[...new Set(active.flatMap(c=>Array.from({length:pinCount(c)},(_,i)=>uf.find(pinKey(c.id,String(i))))))].filter(r=>r!==ground);
 const sources=active.filter(c=>String(c.type).toLowerCase()==="source"),resistors=active.filter(c=>String(c.type).toLowerCase()==="resistor"),capacitors=active.filter(c=>String(c.type).toLowerCase()==="capacitor"),switches=active.filter(c=>String(c.type).toLowerCase()==="switch");
 const node=(c,p)=>uf.find(pinKey(c.id,String(p))),index=new Map(roots.map((r,i)=>[r,i])),size=roots.length+sources.length;
 const resistance=new Map(),capacitance=new Map();
 for(const c of resistors){const value=Number(c.value??220);if(!Number.isFinite(value)||value<=0)throw new CircuitError("Resistor values must be greater than zero ohms.");resistance.set(c.id,value);}
 for(const c of capacitors){const value=Number(c.value??0.0001);if(!Number.isFinite(value)||value<=0)throw new CircuitError("Capacitance values must be greater than zero farads.");capacitance.set(c.id,value);}
 const previous=new Map(capacitors.map(c=>[c.id,0])),samples=[];
 const solveStep=()=>{
  const A=Array.from({length:size},()=>Array(size).fill(0)),z=Array(size).fill(0);
  const stamp=(a,b,g)=>{const i=index.get(a),j=index.get(b);if(i!==undefined)A[i][i]+=g;if(j!==undefined)A[j][j]+=g;if(i!==undefined&&j!==undefined){A[i][j]-=g;A[j][i]-=g;}};
  const inject=(a,b,current)=>{const i=index.get(a),j=index.get(b);if(i!==undefined)z[i]+=current;if(j!==undefined)z[j]-=current;};
  resistors.forEach(c=>stamp(node(c,0),node(c,1),1/resistance.get(c.id)));
  switches.filter(c=>c.closed).forEach(c=>stamp(node(c,0),node(c,1),1e6));
  capacitors.forEach(c=>{const g=capacitance.get(c.id)/dt;stamp(node(c,0),node(c,1),g);inject(node(c,0),node(c,1),g*previous.get(c.id));});
  sources.forEach((c,k)=>{const a=index.get(node(c,0)),b=index.get(node(c,1)),branch=roots.length+k,v=Number(c.value??5);if(!Number.isFinite(v))throw new CircuitError("Voltage source must have a numeric voltage.");if(a!==undefined){A[a][branch]+=1;A[branch][a]+=1;}if(b!==undefined){A[b][branch]-=1;A[branch][b]-=1;}z[branch]=v;});
  return solveLinear(A,z);
 };
 const pinVoltages=x=>{const out={};active.forEach(c=>{for(let p=0;p<pinCount(c);p++){const root=node(c,p);out[pinKey(c.id,String(p))]=root===ground?0:(x[index.get(root)]??0);}});return out;};
 for(let step=1;step<=steps;step++){
  const x=solveStep(),pins=pinVoltages(x),time=Math.min(step*dt,total),branchCurrents=[];
  resistors.forEach(c=>{const v=(pins[pinKey(c.id,"0")]??0)-(pins[pinKey(c.id,"1")]??0);branchCurrents.push({componentId:c.id,type:"resistor",current:v/resistance.get(c.id),voltage:v});});
  capacitors.forEach(c=>{const v=(pins[pinKey(c.id,"0")]??0)-(pins[pinKey(c.id,"1")]??0),current=capacitance.get(c.id)*(v-previous.get(c.id))/dt;branchCurrents.push({componentId:c.id,type:"capacitor",current,voltage:v});previous.set(c.id,v);});
  sources.forEach((c,k)=>branchCurrents.push({componentId:c.id,type:"source",current:x[roots.length+k],voltage:Number(c.value??5)}));
  switches.forEach(c=>{const v=(pins[pinKey(c.id,"0")]??0)-(pins[pinKey(c.id,"1")]??0);branchCurrents.push({componentId:c.id,type:"switch",current:c.closed?v*1e6:0,voltage:v,open:!c.closed});});
  samples.push({time,nodes:pins,branches:branchCurrents});
 }
 return {samples,timeStep:dt,duration:total,steps:samples.length,message:"Transient analysis solved with backward Euler."};
}
