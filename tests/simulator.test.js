import test from "node:test";
import assert from "node:assert/strict";
import {simulateDC,CircuitError} from "../simulator.js";
const c=(id,type,value)=>({id,type,value});
const w=(a,ap,b,bp)=>({from:{componentId:a,pin:String(ap)},to:{componentId:b,pin:String(bp)}});
test("solves a 5V source and 1k resistor to ground",()=>{
 const r=simulateDC({components:[c("v","source",5),c("r","resistor",1000),c("g","ground")],wires:[w("v",0,"r",0),w("r",1,"g",0),w("v",1,"g",0)]});
 assert.ok(Math.abs(r.branches.find(x=>x.componentId==="r").current-0.005)<1e-9);
 assert.ok(Math.abs(r.nodes["v:0"]-5)<1e-9);
});
test("requires an explicit ground",()=>{
 assert.throws(()=>simulateDC({components:[c("v","source",5)]}),e=>e instanceof CircuitError&&e.code==="NO_GROUND");
});
test("rejects dangling wires",()=>{
 assert.throws(()=>simulateDC({components:[c("g","ground")],wires:[w("g",0,"missing",0)]}),e=>e.code==="DANGLING_WIRE");
});
test("rejects zero-ohm resistor values",()=>{
 assert.throws(()=>simulateDC({components:[c("g","ground"),c("r","resistor",0)]}),/greater than zero/);
});
