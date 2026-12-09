import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {buildDaily,generateDailyContent,validateDailyPack} from '../build-daily-content.mjs';
const item={id:'test-original',version:1,type:'learning-tip',level:'A2',text:'Read a little today.',translation:'Hôm nay hãy đọc một chút.',enabled:true,provenance:{sourceName:'Test fixture only',attribution:'Test fixture only',authoringMethod:'test',rightsStatus:'confirmed',reviewStatus:'ai-reviewed',reviewer:'fixture',reviewedAt:'2026-12-09',releaseEligible:true,vietnamLegalContent:'passed'}};
const pack=()=>({schemaVersion:1,version:1,items:[structuredClone(item)]});
test('deterministic bytes, exact descriptor and old no-seed compatibility',()=>{
 const a=buildDaily(pack()),b=buildDaily(pack());assert.deepEqual(a,b);assert.equal(a.descriptor.byteLength,a.bytes.length);assert.equal(a.descriptor.itemCount,1);
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'daily-'));try{assert.equal(generateDailyContent({base}),undefined);}finally{fs.rmSync(base,{recursive:true});}
});
test('reject duplicate ID/date, malformed calendar, enum, empty/oversize text and missing review/rights',()=>{
 for(const change of [p=>p.items.push({...p.items[0]}),p=>{p.items[0].displayDate='2026-02-30';},p=>{p.items[0].type='ad';},p=>{p.items[0].level='C2';},p=>{p.items[0].text='';},p=>{p.items[0].text='x'.repeat(501);},p=>{p.items[0].provenance.rightsStatus='pending';},p=>{p.items[0].provenance.vietnamLegalContent='pending';},p=>{p.items[0].displayDate='2026-12-09';p.items.push({...p.items[0],id:'second'});}]){const p=pack();change(p);assert.throws(()=>validateDailyPack(p));}
});
test('immutable artifact and version conflict; check cannot create',()=>{
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'daily-'));try{
 fs.mkdirSync(path.join(base,'daily-content/en-vi'),{recursive:true});const src=path.join(base,'daily-content/en-vi/seed.json');fs.writeFileSync(src,JSON.stringify(pack()));
 assert.throws(()=>generateDailyContent({base,check:true}));const d=generateDailyContent({base});assert.deepEqual(generateDailyContent({base,check:true}),d);
 const changed=pack();changed.items[0].text='Changed.';fs.writeFileSync(src,JSON.stringify(changed));assert.throws(()=>generateDailyContent({base}));
 }finally{fs.rmSync(base,{recursive:true});}
});

test('aggregate UTF-8 cap is enforced even for individually valid items',()=>{
 const p=pack();p.items=Array.from({length:5000},(_,n)=>({...structuredClone(item),id:`cap-${n}`,text:'x'.repeat(500),translation:'y'.repeat(500)}));assert.throws(()=>buildDaily(p));
});
