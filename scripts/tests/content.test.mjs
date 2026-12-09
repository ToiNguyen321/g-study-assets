import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {repo,validateItem,schemaCheck,releaseAllowed,hash} from '../lib/content.mjs';
import {validateAll,similarity} from '../validate-content.mjs';
const seed=JSON.parse(fs.readFileSync(path.join(repo,'drafts/learning-content/en-vi/lessons/a1/a1-07-v1.json')));
const copy=()=>structuredClone(seed);
function broken(edit,pattern) {const x=copy();edit(x);assert.throws(()=>validateItem(x,'lesson'),pattern);}
test('existing schema-compatible draft passes',()=>validateItem(seed,'lesson'));
test('UTF-16 offsets accept astral character and reject shifted offsets',()=>{
 const x=copy();x.sourceText='🎵 '+x.sourceText;
 x.segments.forEach(s=>{s.startOffset+=3;s.endOffset+=3;});
 x.segments[0].text='🎵 '+x.segments[0].text;x.segments[0].startOffset=0;x.wordCount++;
 validateItem(x,'lesson');
 x.segments[1].startOffset--;assert.throws(()=>validateItem(x,'lesson'),/slice differs/);
});
test('uncovered text, stale counts and missing translation fail',()=>{
 broken(x=>x.segments.pop(),/Uncovered source tail/);
 broken(x=>x.wordCount++,/wordCount/);
 broken(x=>x.segments[0].translationVi='',/empty string|Vietnamese/);
});
test('invalid quiz answers and duplicate option text fail',()=>{
 broken(x=>x.quiz[0].correctOptionId='missing',/answer key/);
 broken(x=>x.quiz[0].options[1].text=x.quiz[0].options[0].text,/Duplicate option text/);
});
test('incorrect word links and IPA locale fail',()=>{
 broken(x=>x.suggestedWords[0].sourceSegmentId='missing',/linked segment/);
 broken(x=>{x.suggestedWords[0].phonetic='/x/';x.suggestedWords[0].phoneticLocale='en-GB';},/constant|IPA/);
});
test('IPA requires traceable American pronunciation verification',()=>{
 const x=copy(), w=x.suggestedWords[0];
 w.phonetic='/test/';w.phoneticLocale='en-US';
 assert.throws(()=>validateItem(x,'lesson'),/verification evidence/);
 w.phoneticVerification={sourceName:'Test-only source',sourceUrl:'https://example.org/pronunciation',verifiedAt:'2026-12-09',verifiedBy:'Test fixture',locale:'en-US'};
 validateItem(x,'lesson');
 w.phoneticVerification.locale='en-GB';assert.throws(()=>validateItem(x,'lesson'),/American English/);
 w.phoneticVerification.locale='en-US';w.phoneticVerification.sourceUrl='file:///tmp/source';
 assert.throws(()=>validateItem(x,'lesson'),/HTTPS/);
});
test('unconfirmed rights never become public',()=>{
 assert.equal(releaseAllowed(seed),false);
 broken(x=>x.provenance.releaseEligible=true,/Release asserted/);
 const x=copy();Object.assign(x.provenance,{releaseEligible:true,rightsStatus:'confirmed',license:'Owner-supplied terms (test fixture)'});
 assert.equal(releaseAllowed(x),true);x.provenance.reviewStatus='draft';assert.equal(releaseAllowed(x),false);
});
test('global IDs and near-duplicate text are checked',()=>{
 const item={file:path.join(repo,'drafts/learning-content/en-vi/lessons/a1/a1-07-v1.json'),relative:'test',kind:'lesson',x:copy()};
 assert.equal(validateAll([item]).errors.length,0);
 assert.match(validateAll([item,item]).errors[0].message,/ID conflicts/);
 const duplicate=structuredClone(item);duplicate.x.lessonId='new-id';duplicate.file=path.join(repo,'drafts/learning-content/en-vi/lessons/a1/new-id-v1.json');
 const rename=s=>s.replaceAll('a1-07','new-id');
 duplicate.x=JSON.parse(rename(JSON.stringify(duplicate.x)));
 assert.match(validateAll([item,duplicate]).errors[0].message,/Duplicate text/);
 assert.equal(similarity(['a','b'],['a','b']),1);
});
test('semantically rejected IDs cannot return to a catalog build',()=>{
 const x=copy();
 const item={file:path.join(repo,'drafts/learning-content/en-vi/lessons/a1/a1-07-v1.json'),relative:'test',kind:'lesson',x};
 const report=validateAll([item],new Set([x.lessonId]));
 assert.match(report.errors[0].message,/Rejected content ID/);
});
test('schema integer and keyword failures are explicit',()=>{
 assert.throws(()=>schemaCheck(1.5,{type:'integer'}),/expected/);
 assert.throws(()=>schemaCheck({}, {unexpectedKeyword:true}),/Unsupported/);
});
test('SHA-256 is deterministic and changes on byte changes',()=>{
 assert.equal(hash('abc'),'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
 assert.notEqual(hash('abc'),hash('abc\n'));
});

test('public push guard rejects drafts and embedded authoring data',async()=>{
 const {checkChangedPath}=await import('../check-public-push.mjs');
 assert.throws(()=>checkChangedPath('drafts/learning-content/en-vi/lessons/a1/test.json',()=>''),/draft forbidden/);
 assert.throws(()=>checkChangedPath('scripts/authoring/a1.py',()=>''),/embed unapproved/);
 assert.throws(()=>checkChangedPath('learning-content/en-vi/lessons/a1/test.json',()=>JSON.stringify(seed)),/Unapproved public/);
 checkChangedPath('scripts/validate-content.mjs',()=> '');
});

test('deck requires 20 complete entries with distinct IDs and terms',()=>{
 const d={deckId:'test-deck',version:1,level:'B1',title:'Test fixture',topicIds:['test'],tier:'full',provenance:structuredClone(seed.provenance),entries:Array.from({length:20},(_,i)=>({entryId:`test-deck-${i}`,surfaceForm:`sample${i}`,type:'word',partOfSpeech:'noun',meaning:'mục thử nghiệm',example:`Use sample${i}.`,exampleTranslation:`Dùng mục thử nghiệm số ${i}.`}))};
 validateItem(d,'deck');
 const missing=structuredClone(d);missing.entries.pop();assert.throws(()=>validateItem(missing,'deck'),/too few/);
 const duplicate=structuredClone(d);duplicate.entries[1].entryId=duplicate.entries[0].entryId;assert.throws(()=>validateItem(duplicate,'deck'),/Duplicate entry/);
 const noPOS=structuredClone(d);delete noPOS.entries[0].partOfSpeech;assert.throws(()=>validateItem(noPOS,'deck'),/missing partOfSpeech/);
});

test('word links use token boundaries and accept common suffixes',async()=>{
 const {containsTerm}=await import('../lib/content.mjs');
 assert.equal(containsTerm('The part is broken.','art'),false);
 assert.equal(containsTerm('They reheated the soup.','reheat'),true);
 assert.equal(containsTerm('She prefers landscapes.','landscape'),true);
 assert.equal(containsTerm('He shrugged, then spoke.','shrug'),true);
 assert.equal(containsTerm('We are shredding paper.','shred'),true);
 assert.equal(containsTerm('She pitted the cherries.','pit'),true);
 assert.equal(containsTerm('The club studied the map.','study'),true);
 assert.equal(containsTerm('He is making a model.','make'),true);
 assert.equal(containsTerm('The shredder stopped.','shred'),false);
 assert.equal(containsTerm('The pitfall was obvious.','pit'),false);
});

test('catalog integration catches changed bytes and rejects an unapproved public file',async()=>{
 const {mkdtempSync,mkdirSync,copyFileSync,readFileSync,appendFileSync,rmSync}=await import('node:fs');
 const {tmpdir}=await import('node:os');
 const {spawnSync}=await import('node:child_process');
 const dir=mkdtempSync(path.join(tmpdir(),'gstudy-catalog-'));
 try {
  for(const f of ['scripts/lib/content.mjs','scripts/build-catalog.mjs','scripts/validate-content.mjs','schemas/lesson.schema.json','schemas/deck.schema.json','schemas/legacy-inventory.json']) {
   mkdirSync(path.dirname(path.join(dir,f)),{recursive:true});copyFileSync(path.join(repo,f),path.join(dir,f));
  }
  const relative='drafts/learning-content/en-vi/lessons/a1/a1-07-v1.json';
  mkdirSync(path.dirname(path.join(dir,relative)),{recursive:true});copyFileSync(path.join(repo,relative),path.join(dir,relative));
  const run=(...args)=>spawnSync(process.execPath,[path.join(dir,'scripts/build-catalog.mjs'),...args],{cwd:tmpdir(),encoding:'utf8'});
  assert.equal(run('--internal').status,0);
  const c=JSON.parse(readFileSync(path.join(dir,'drafts/learning-content/en-vi/catalog.json')));
  assert.equal(c.internalOnly,true);assert.equal(c.lessons.length,1);
  const bytes=readFileSync(path.join(dir,relative));
  assert.equal(c.lessons[0].download.sha256,hash(bytes));assert.equal(c.lessons[0].download.byteLength,bytes.length);
  appendFileSync(path.join(dir,relative),'\n');
  const stale=run('--internal','--check');assert.notEqual(stale.status,0);assert.match(stale.stderr,/Catalog out of date/);
  assert.equal(run().status,0);
  assert.equal(JSON.parse(readFileSync(path.join(dir,'learning-content/en-vi/catalog.json'))).lessons.length,0);
  const publicFile=path.join(dir,'learning-content/en-vi/lessons/a1/a1-07-v1.json');mkdirSync(path.dirname(publicFile),{recursive:true});
  copyFileSync(path.join(dir,relative),publicFile);rmSync(path.join(dir,relative));
  const refused=run();assert.notEqual(refused.status,0);assert.match(refused.stderr,/Unapproved file in public tree/);
 } finally {rmSync(dir,{recursive:true,force:true});}
});

test('editorial review records bind to the exact bytes and ID',async()=>{
 const {checkReviewRecords}=await import('../check-reviews.mjs');
 const item={relative:'drafts/test.json',bytes:Buffer.from('original'),x:{lessonId:'ext-test'}};
 const record={reviewer:'independent reviewer',reviewedAt:'2026-12-08',items:[{id:'ext-test',path:item.relative,sha256:hash(item.bytes),status:'passed',independent:true,notes:'Read all bilingual content.'}]};
 assert.equal(checkReviewRecords([item],[{file:'review.json',record}]).reviewedFiles,1);
 const changed={...item,bytes:Buffer.from('edited')};
 assert.match(checkReviewRecords([changed],[{file:'review.json',record}]).errors[0].message,/Stale review/);
 const wrong=structuredClone(record);wrong.items[0].id='ext-other';
 assert.match(checkReviewRecords([item],[{file:'review.json',record:wrong}]).errors[0].message,/ID mismatch/);
});
