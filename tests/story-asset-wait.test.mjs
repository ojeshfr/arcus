import test from "node:test";
import assert from "node:assert/strict";
import {waitForStoryAssets} from "../src/lib/share-image.ts";
class FakeImage {
 constructor(complete=false,decode=()=>Promise.resolve()){this.complete=complete;this.decode=decode;this.events=new Map();}
 addEventListener(name,fn){this.events.set(name,fn);}
 removeEventListener(name,fn){if(this.events.get(name)===fn)this.events.delete(name);}
 emit(name){this.events.get(name)?.();}
}
const node=images=>({querySelectorAll:()=>images});
test("unresolved fonts reject without hanging",async()=>{
 await assert.rejects(waitForStoryAssets(node([]),new Promise(()=>{}),{timeoutMs:20}),/timed out waiting for fonts/);
});
test("load error, load success and already-complete decode failures settle and clean listeners",async()=>{
 for(const event of ["load","error"]){const img=new FakeImage();const p=waitForStoryAssets(node([img]),Promise.resolve(),{timeoutMs:500});await new Promise(r=>setImmediate(r));assert.equal(img.events.size,2);img.emit(event);await p;assert.equal(img.events.size,0);}
 const complete=new FakeImage(true,()=>Promise.reject(new Error("unsupported image")));
 await waitForStoryAssets(node([complete]),Promise.resolve(),{timeoutMs:500});
});
test("blocked images and decode reject; sibling listeners cleaned",async()=>{
 const one=new FakeImage(),two=new FakeImage();
 await assert.rejects(waitForStoryAssets(node([one,two]),Promise.resolve(),{timeoutMs:30}),/timed out loading images/);
 assert.equal(one.events.size,0);assert.equal(two.events.size,0);
 await assert.rejects(waitForStoryAssets(node([new FakeImage(true,()=>new Promise(()=>{}))]),Promise.resolve(),{timeoutMs:30}),/timed out decoding images/);
});
