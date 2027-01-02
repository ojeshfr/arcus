import test from "node:test";
import assert from "node:assert/strict";
import {workoutMediaSchema} from "../src/features/import-export/restore-schema.ts";
const media=(payload,extra={})=>({id:"synthetic",type:"image",name:"example",mimeType:"image/jpeg",dataUrl:"data:image/jpeg;base64,"+payload,...extra});
test("impossible base64 lengths and padding fail before restore",()=>{for(const payload of ["A","AAAAA","AAAA=","A=","AA=","A==","AAAA==","A===","====","==","AA=A","=AAA","AA==AAAA","AA-_","AA AA","AA\nAA",""]){assert.equal(workoutMediaSchema.safeParse(media(payload)).success,false,payload);}});
test("valid padded and unpadded browser-compatible base64 remains accepted",()=>{for(const payload of ["TQ==","TWE=","TWFu","TQ","TWE","TWFu+/"]){assert.equal(workoutMediaSchema.safeParse(media(payload)).success,true,payload);}});
test("header type and MIME mismatches remain rejected",()=>{assert.equal(workoutMediaSchema.safeParse(media("TWFu",{mimeType:"image/png"})).success,false);assert.equal(workoutMediaSchema.safeParse(media("TWFu",{type:"video"})).success,false);});
