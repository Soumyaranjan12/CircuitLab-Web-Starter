import test from "node:test";
import assert from "node:assert/strict";
import {catalog,groups,lessons} from "../components.js";
test("component catalogue contains broad coverage across categories",()=>{assert.ok(catalog.length>=110);assert.ok(groups.length>=18);});
test("component names are unique and every pin map is well formed",()=>{const names=catalog.map(p=>p.name);assert.equal(new Set(names).size,names.length);for(const p of catalog){assert.ok(p.name);assert.ok(Array.isArray(p.pins));assert.ok(p.pins.every(x=>typeof x==="string"&&x.length>0));assert.ok(p.group);assert.ok(p.desc.length>20);}});
test("potentiometers expose both track ends and the wiper",()=>{for(const name of ["Potentiometer","Trimmer Potentiometer"]){const part=catalog.find(p=>p.name===name);assert.deepEqual(part.pins,["A","W","B"]);assert.equal(part.type,"potentiometer");}});
test("learning curriculum contains complete lessons and worked checks",()=>{assert.ok(lessons.length>=15);for(const l of lessons){assert.ok(l.title);assert.ok(l.body.length>=3);assert.ok(l.example);assert.ok(l.quiz);assert.ok(l.answer);assert.ok(l.why);}});
