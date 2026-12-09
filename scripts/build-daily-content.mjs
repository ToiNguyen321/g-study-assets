import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
export const dailyCap=2*1024*1024;
const levels=['A1','A2','B1','B2','C1',null];
const types=['motivation','humor','life','expression','learning-tip'];
const str=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[<>]|https?:\/\//i.test(v)&&![...v].some(c=>c.charCodeAt(0)<32);
export function validDate(v){
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
 const d=new Date(v+'T00:00:00Z'); return Number.isFinite(+d)&&d.toISOString().slice(0,10)===v;
}
/** Only reviewed, rights-confirmed seed can become public. No implicit approval or content generation. */
export function validateDailyPack(pack){
 assert.equal(pack.schemaVersion,1);assert(Number.isSafeInteger(pack.version)&&pack.version>0);
 assert(Array.isArray(pack.items)&&pack.items.length>0&&pack.items.length<=5000);
 const ids=new Set(), dates=new Set();
 for(const i of pack.items){
  assert(str(i.id,100)&&/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(i.id)&&!ids.has(i.id));ids.add(i.id);
  assert(Number.isSafeInteger(i.version)&&i.version>0);assert(types.includes(i.type)&&levels.includes(i.level));
  assert(str(i.text,500)&&str(i.translation,500)&&typeof i.enabled==='boolean');
  if(i.displayDate!==undefined){assert(validDate(i.displayDate));if(i.enabled){assert(!dates.has(i.displayDate));dates.add(i.displayDate);}}
  const p=i.provenance;assert(p&&str(p.sourceName,200)&&str(p.attribution,500)&&str(p.authoringMethod,200));
  assert(p.rightsStatus==='confirmed'&&['ai-reviewed','approved'].includes(p.reviewStatus)&&p.releaseEligible===true);
  assert(str(p.reviewer,200)&&validDate(p.reviewedAt)&&p.vietnamLegalContent==='passed');
 }
 return pack;
}
export function buildDaily(seed){
 validateDailyPack(seed);
 const pack={schemaVersion:1,version:seed.version,items:[...seed.items].sort((a,b)=>a.id.localeCompare(b.id))};
 const bytes=Buffer.from(JSON.stringify(pack,null,2)+'\n');assert(bytes.length<=dailyCap);
 const sha256=createHash('sha256').update(bytes).digest('hex');
 return {bytes,descriptor:{schemaVersion:1,version:pack.version,path:`daily-content/en-vi/v${pack.version}-${sha256}.json`,byteLength:bytes.length,sha256,itemCount:pack.items.length}};
}
export function generateDailyContent({base=root,check=false}={}){
 const source=path.join(base,'daily-content/en-vi/seed.json');
 if(!fs.existsSync(source))return undefined;
 const {bytes,descriptor}=buildDaily(JSON.parse(fs.readFileSync(source,'utf8')));
 const dir=path.join(base,'daily-content/en-vi');
 for(const f of fs.readdirSync(dir).filter(f=>f.startsWith(`v${descriptor.version}-`)&&f.endsWith('.json'))){
  assert.equal(f,path.basename(descriptor.path),'Daily content version already exists with different bytes');
 }
 const dest=path.join(base,descriptor.path);
 if(fs.existsSync(dest))assert.deepEqual(fs.readFileSync(dest),bytes);
 else {assert(!check,'Missing immutable daily artifact');fs.writeFileSync(dest,bytes);}
 return descriptor;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 assert(process.argv.slice(2).every(a=>a==='--check'));
 generateDailyContent({check:process.argv.includes('--check')});
}
