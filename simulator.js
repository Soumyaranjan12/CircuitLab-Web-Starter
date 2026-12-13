/**
 * CircuitLab DC operating-point solver.
 * Supports resistors, DC voltage sources, closed/open switches and ground.
 * Uses modified nodal analysis (MNA) with partial-pivot Gaussian elimination.
 */
export class CircuitError extends Error {
  constructor(message, code = "INVALID_CIRCUIT") { super(message); this.name = "CircuitError"; this.code = code; }
}
const pinKey = (componentId, pin) => componentId + ":" + pin;
class UnionFind {
  constructor(items) { this.parent = new Map(items.map(x => [x, x])); }
  find(x) { const p = this.parent.get(x); if (p !== x) this.parent.set(x, this.find(p)); return this.parent.get(x); }
  join(a,b) { const x=this.find(a), y=this.find(b); if(x!==y)this.parent.set(y,x); }
}
function solveLinear(A, b) {
  const n=b.length, m=A.map((row,i)=>[...row,b[i]]);
  for(let c=0;c<n;c++){
    let pivot=c;
    for(let r=c+1;r<n;r++)if(Math.abs(m[r][c])>Math.abs(m[pivot][c]))pivot=r;
    if(Math.abs(m[pivot][c])<1e-12)throw new CircuitError("Circuit is floating or has no unique DC solution.","SINGULAR_MATRIX");
    [m[c],m[pivot]]=[m[pivot],m[c]];
    const d=m[c][c];for(let j=c;j<=n;j++)m[c][j]/=d;
    for(let r=0;r<n;r++){if(r===c)continue;const f=m[r][c];if(!f)continue;for(let j=c;j<=n;j++)m[r][j]-=f*m[c][j];}
  }
  return m.map(row=>row[n]);
}
export function simulateDC({components=[],wires=[]}={}) {
  if(!Array.isArray(components)||!Array.isArray(wires))throw new CircuitError("Invalid circuit document.");
  const byId=new Map(components.map(c=>[c.id,c]));
  if(byId.size!==components.length)throw new CircuitError("Component IDs must be unique.");
  const pins=[];
  for(const c of components){
    const type=String(c.type||"").toLowerCase();
    const count=Array.isArray(c.pins)&&c.pins.length?c.pins.length:(type==="ground"?1:2);
    for(let i=0;i<count;i++)pins.push(pinKey(c.id,String(i)));
  }
  const uf=new UnionFind(pins);
  for(const w of wires){
    const a=pinKey(w.from?.componentId,String(w.from?.pin)),b=pinKey(w.to?.componentId,String(w.to?.pin));
    if(!uf.parent.has(a)||!uf.parent.has(b))throw new CircuitError("A wire references a missing component pin.","DANGLING_WIRE");
    uf.join(a,b);
  }
  const grounds=components.filter(c=>String(c.type).toLowerCase()==="ground");
  if(!grounds.length)throw new CircuitError("Add a ground symbol before running a DC simulation.","NO_GROUND");
  const ground=uf.find(pinKey(grounds[0].id,"0"));
  const roots=[...new Set(pins.map(p=>uf.find(p)))].filter(r=>r!==ground);
  const index=new Map(roots.map((r,i)=>[r,i]));
  const voltageSources=components.filter(c=>String(c.type).toLowerCase()==="source");
  const size=roots.length+voltageSources.length;
  if(!size) return {nodes:{},branches:[],message:"Ground-only circuit."};
  const A=Array.from({length:size},()=>Array(size).fill(0)),z=Array(size).fill(0);
  const node=(c,p)=>uf.find(pinKey(c.id,String(p)));
  const stampConductance=(a,b,g)=>{const i=index.get(a),j=index.get(b);if(i!==undefined)A[i][i]+=g;if(j!==undefined)A[j][j]+=g;if(i!==undefined&&j!==undefined){A[i][j]-=g;A[j][i]-=g;}};
  const branches=[];
  components.forEach(c=>{
    const type=String(c.type).toLowerCase(),a=node(c,0),b=node(c,1);
    if(type==="resistor"){
      const r=Number(c.value??220);if(!Number.isFinite(r)||r<=0)throw new CircuitError("Resistor values must be greater than zero ohms.");
      stampConductance(a,b,1/r);branches.push({componentId:c.id,type,current:0,voltage:0,resistance:r});
    } else if(type==="switch"){
      if(c.closed)stampConductance(a,b,1e6);branches.push({componentId:c.id,type,current:0,voltage:0,open:!c.closed});
    } else if(type==="source"){
      const v=Number(c.value??5);if(!Number.isFinite(v))throw new CircuitError("Voltage source must have a numeric voltage.");
      const k=roots.length+voltageSources.findIndex(s=>s.id===c.id),i=index.get(a),j=index.get(b);
      if(i!==undefined){A[i][k]+=1;A[k][i]+=1;}if(j!==undefined){A[j][k]-=1;A[k][j]-=1;}z[k]=v;
      branches.push({componentId:c.id,type,current:0,voltage:v});
    } else if(type==="ground"){} 
    else if(type==="capacitor") branches.push({componentId:c.id,type,current:0,voltage:0,dcOpen:true});
    else throw new CircuitError("Unsupported simulation component: "+c.name+".","UNSUPPORTED_COMPONENT");
  });
  const x=solveLinear(A,z),voltages={};
  roots.forEach((r,i)=>voltages[r]=x[i]);
  const voltageOf=(root)=>root===ground?0:(voltages[root]??0);
  const pinVoltages={};
  components.forEach(c=>{const count=Array.isArray(c.pins)&&c.pins.length?c.pins.length:(String(c.type).toLowerCase()==="ground"?1:2);for(let p=0;p<count;p++)pinVoltages[pinKey(c.id,String(p))]=voltageOf(node(c,p));});
  branches.forEach(br=>{
    const c=byId.get(br.componentId),va=pinVoltages[pinKey(c.id,"0")]||0,vb=pinVoltages[pinKey(c.id,"1")]||0;
    br.voltage=va-vb;
    if(br.type==="resistor")br.current=br.voltage/br.resistance;
    if(br.type==="source")br.current=x[roots.length+voltageSources.findIndex(s=>s.id===c.id)];
    if(br.type==="switch"&&c.closed)br.current=br.voltage*1e6;
  });
  return {nodes:pinVoltages,branches,ground:grounds[0].id,message:"DC operating point solved."};
}
