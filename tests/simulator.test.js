import test from "node:test";
import assert from "node:assert/strict";
import {simulateDC,simulateTransient,CircuitError} from "../simulator.js";
const c=(id,type,value,pins)=>({id,type,value,pins});
const w=(a,ap,b,bp)=>({from:{componentId:a,pin:String(ap)},to:{componentId:b,pin:String(bp)}});
const basic=()=>({components:[c("v","source",5),c("r","resistor",1000),c("g","ground")],wires:[w("v",0,"r",0),w("r",1,"g",0),w("v",1,"g",0)]});
test("solves a 5V source and 1k resistor to ground",()=>{const r=simulateDC(basic());assert.ok(Math.abs(r.branches.find(x=>x.componentId==="r").current-0.005)<1e-9);assert.ok(Math.abs(r.nodes["v:0"]-5)<1e-9);});
test("requires an explicit ground",()=>assert.throws(()=>simulateDC({components:[c("v","source",5)]}),e=>e instanceof CircuitError&&e.code==="NO_GROUND"));
test("rejects dangling wires",()=>assert.throws(()=>simulateDC({components:[c("g","ground")],wires:[w("g",0,"missing",0)]}),e=>e.code==="DANGLING_WIRE"));
test("rejects zero-ohm resistor values",()=>{const p=basic();p.components.find(x=>x.id==="r").value=0;assert.throws(()=>simulateDC(p),/greater than zero/);});
test("ignores disconnected reference components",()=>{const p=basic();p.components.push(c("sensor","sensor","",["VCC","GND"]));const r=simulateDC(p);assert.equal(r.branches.length,2);});
test("rejects a connected component without a DC model",()=>{const p=basic();p.components.push(c("led","led","",["A","K"]));p.wires.push(w("r",0,"led",0));assert.throws(()=>simulateDC(p),e=>e.code==="UNSUPPORTED_COMPONENT");});
test("solves series resistors and conserves current",()=>{const p={components:[c("v","source",10),c("r1","resistor",1000),c("r2","resistor",1000),c("g","ground")],wires:[w("v",0,"r1",0),w("r1",1,"r2",0),w("r2",1,"g",0),w("v",1,"g",0)]};const r=simulateDC(p);assert.ok(Math.abs(r.branches.find(x=>x.componentId==="r1").current-.005)<1e-9);assert.ok(Math.abs(r.branches.find(x=>x.componentId==="r2").current-.005)<1e-9);});
test("reports singular floating networks",()=>{const p={components:[c("v","source",5),c("r","resistor",1000),c("g","ground")],wires:[w("v",0,"r",0),w("r",1,"v",1)]};assert.throws(()=>simulateDC(p),e=>e.code==="SINGULAR_MATRIX");});

test("models an open switch as a zero-current branch",()=>{const p={components:[c("v","source",5),c("s","switch",""),c("r","resistor",1000),c("g","ground")],wires:[w("v",0,"s",0),w("s",1,"r",0),w("r",1,"g",0),w("v",1,"g",0)]};const r=simulateDC(p);assert.equal(r.branches.find(x=>x.componentId==="s").current,0);assert.equal(r.branches.find(x=>x.componentId==="s").open,true);});
test("models a closed switch with a small on resistance",()=>{const p={components:[c("v","source",5),{...c("s","switch",""),closed:true},c("r","resistor",1000),c("g","ground")],wires:[w("v",0,"s",0),w("s",1,"r",0),w("r",1,"g",0),w("v",1,"g",0)]};const r=simulateDC(p);assert.ok(Math.abs(r.branches.find(x=>x.componentId==="r").current-.005)<1e-7);});

test("simulates an RC charging transient",()=>{const p={components:[c("v","source",5),c("r","resistor",1000),c("cap","capacitor",0.0001),c("g","ground")],wires:[w("v",0,"r",0),w("r",1,"cap",0),w("cap",1,"g",0),w("v",1,"g",0)]};const r=simulateTransient({...p,timeStep:.001,duration:.5});assert.equal(r.samples.length,500);const final=r.samples.at(-1).branches.find(x=>x.componentId==="cap");assert.ok(final.voltage>4.95&&final.voltage<5);});
test("rejects invalid transient capacitance",()=>{const p={components:[c("v","source",5),c("r","resistor",1000),c("cap","capacitor",0),c("g","ground")],wires:[w("v",0,"r",0),w("r",1,"cap",0),w("cap",1,"g",0),w("v",1,"g",0)]};assert.throws(()=>simulateTransient(p),/Capacitance values/);});
test("bounds transient simulation work",()=>assert.throws(()=>simulateTransient({components:[],wires:[],timeStep:.00001,duration:1}),e=>e.code==="STEP_LIMIT"));
