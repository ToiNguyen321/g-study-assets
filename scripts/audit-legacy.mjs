// Read-only diagnostics. Never normalize, rewrite, or silently approve a source pack.
import fs from 'node:fs';
import path from 'node:path';
import {repo, assert, hash, normalize, validateItem} from './lib/content.mjs';

const index=process.argv.indexOf('--source');
assert(index>0 && process.argv[index+1], 'Usage: node scripts/audit-legacy.mjs --source PACK_DIRECTORY [--report]');
const directory=path.resolve(process.argv[index+1]);
const baseline=JSON.parse(fs.readFileSync(path.join(repo,'schemas/legacy-inventory.json')));
const report={schemaVersion:1,auditedAt:new Date().toISOString(),readOnly:true,
  scope:'The two original packs only; editorial review is recorded separately.',
  sources:[],items:[],globalIssues:[],counts:{lessons:0,decks:0,phoneticEntries:0},
  limits:['Structural diagnostics do not verify translation meaning, CEFR or pronunciation accuracy.',
    'IPA-isolated checks remove phonetics from an in-memory diagnostic copy only; original bytes remain untouched.',
    'An editorial pass does not grant distribution rights or establish source verification for existing IPA.']};
const ids=new Set(),texts=new Set();
for(const name of ['starter-draft.json','full-draft.json']) {
 const file=path.join(directory,name),bytes=fs.readFileSync(file),pack=JSON.parse(bytes);
 const expected=baseline.sources.find(s=>s.name===name);
 assert(hash(bytes)===expected?.sha256,`Original pack checksum changed: ${name}`);
 report.sources.push({name,sha256:hash(bytes),byteLength:bytes.length});
 for(const [key,kind] of [['lessons','lesson'],['decks','deck']])for(const x of pack[key]) {
  const id=x.lessonId??x.deckId,issues=[];
  const allIds=[id,...(x.segments??[]).map(s=>s.segmentId),...(x.entries??[]).map(e=>e.entryId),
    ...(x.quiz??[]).flatMap(q=>[q.itemId,...q.options.map(o=>o.optionId)])];
  for(const value of allIds){if(ids.has(value))report.globalIssues.push({id:value,message:'Duplicate global ID'});ids.add(value);}
  if(kind==='lesson') {const text=normalize(x.sourceText);if(texts.has(text))report.globalIssues.push({id,message:'Duplicate full reading text'});texts.add(text);}
  let strictStatus='passed';
  try{validateItem(x,kind);}catch(e){strictStatus='needs-correction';issues.push({code:'strict-contract',message:e.message});}
  const words=x.suggestedWords??x.entries;
  const phonetics=words.filter(w=>w.phonetic!=null);
  report.counts.phoneticEntries+=phonetics.length;
  const unverified=phonetics.filter(w=>!w.phoneticVerification);
  if(unverified.length)issues.push({code:'unverified-ipa',count:unverified.length,message:'Existing IPA has no per-entry source verification evidence; accuracy not established.'});
  // Isolate structural errors masked by the first missing IPA-evidence failure.
  const diagnostic=structuredClone(x);
  for(const w of diagnostic.suggestedWords??diagnostic.entries){delete w.phonetic;delete w.phoneticLocale;delete w.phoneticVerification;}
  let structuralStatus='passed';
  try{validateItem(diagnostic,kind);}catch(e){structuralStatus='needs-correction';issues.push({code:'structural-without-ipa',message:e.message});}
  report.items.push({id,kind,level:x.level,pack:name,objectSha256:hash(JSON.stringify(x)),
    strictStatus,structuralStatus,editorialStatus:'see-independent-legacy-review-reports',
    distributionEligible:false,issues});
  report.counts[key]++;
 }
 assert(hash(fs.readFileSync(file))===hash(bytes),`Pack changed during audit: ${name}`);
}
report.counts.structurallyPassed=report.items.filter(i=>i.structuralStatus==='passed').length;
report.counts.strictPassed=report.items.filter(i=>i.strictStatus==='passed').length;
if(process.argv.includes('--report')){
 fs.mkdirSync(path.join(repo,'reports'),{recursive:true});
 fs.writeFileSync(path.join(repo,'reports/legacy-technical-audit.json'),JSON.stringify(report,null,2)+'\n');
}
console.log(JSON.stringify({counts:report.counts,globalIssues:report.globalIssues,readOnly:true},null,2));
if(report.globalIssues.length || report.items.some(i=>i.structuralStatus!=='passed'))process.exitCode=1;
