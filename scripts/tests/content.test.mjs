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
});
