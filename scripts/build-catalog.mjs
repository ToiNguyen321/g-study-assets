import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
const root = 'learning-content/en-vi';
const levels = ['A1','A2','B1','B2','C1'];
const seen = new Set();
function assert(ok, msg) { if (!ok) throw new Error(msg); }
function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name)).flatMap(e=>{
    assert(!e.isSymbolicLink(), 'Symlink forbidden');
    const p=path.join(dir,e.name);
    return e.isDirectory()?walk(p):p.endsWith('.json')?[p]:[];
  });
}
function read(kind) {
  return walk(path.join(root,kind)).map(file=>{
    const bytes=fs.readFileSync(file), x=JSON.parse(bytes.toString('utf8'));
    const id=kind==='lessons'?x.lessonId:x.deckId;
    assert(typeof id==='string' && /^[a-z0-9-]+$/.test(id) && !seen.has(id), 'Invalid or duplicate ID: '+file);
    seen.add(id);
    assert(levels.includes(x.level) && Number.isInteger(x.version) && x.version>0 && typeof x.title==='string' && x.title.trim(), 'Invalid metadata: '+file);
    assert(x.provenance?.releaseEligible===true && x.provenance?.rightsStatus==='confirmed' && typeof x.provenance?.license==='string' && x.provenance.license.trim(), 'Unapproved content: '+file);
    if(kind==='lessons'){
      assert(typeof x.sourceText==='string' && x.sourceText.trim() && Array.isArray(x.segments) && x.segments.length>0,'Invalid source: '+file);
      let end=0; const ids=new Set();
      for(const s of x.segments){
        assert(Number.isInteger(s.startOffset)&&Number.isInteger(s.endOffset)&&s.startOffset>=end&&s.endOffset>s.startOffset&&s.endOffset<=x.sourceText.length&&x.sourceText.slice(s.startOffset,s.endOffset)===s.text&&typeof s.translationVi==='string'&&s.translationVi.trim()&&!ids.has(s.segmentId),'Invalid segment: '+file);
        assert(!x.sourceText.slice(end,s.startOffset).trim(),'Uncovered source: '+file);
        ids.add(s.segmentId);end=s.endOffset;
      }
      assert(!x.sourceText.slice(end).trim(),'Uncovered source tail: '+file);
      assert(Array.isArray(x.suggestedWords)&&x.suggestedWords.length>=5&&x.suggestedWords.length<=10&&x.suggestedWords.every(w=>ids.has(w.sourceSegmentId)&&w.meaning&&w.surfaceForm),'Invalid suggested words: '+file);
      assert(Array.isArray(x.quiz)&&x.quiz.length===3&&x.quiz.every(q=>q.options?.length===4&&new Set(q.options.map(o=>o.optionId)).size===4&&q.options.some(o=>o.optionId===q.correctOptionId)&&q.rationaleVi),'Invalid quiz: '+file);
    } else {
      assert(Array.isArray(x.entries)&&x.entries.length===20&&new Set(x.entries.map(e=>e.entryId)).size===20&&x.entries.every(e=>e.surfaceForm&&e.meaning&&e.example&&e.exampleTranslation),'Invalid deck: '+file);
    }
    return { [kind==='lessons'?'lessonId':'deckId']:id,version:x.version,level:x.level,title:x.title,topicIds:x.topicIds??[],...(kind==='lessons'?{descriptionVi:x.descriptionVi,wordCount:x.wordCount}:{entryCount:x.entries.length}),download:{path:path.relative(root,file).split(path.sep).join('/'),byteLength:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')} };
  });
}
const catalog={schemaVersion:1,catalogVersion:process.argv[2]??'0.1.0',targetLanguage:'en',explanationLanguage:'vi',lessons:read('lessons'),decks:read('decks')};
const output=JSON.stringify(catalog,null,2)+'\n';
if(process.argv.includes('--check')) assert(fs.readFileSync(path.join(root,'catalog.json'),'utf8')===output,'Catalog out of date');
else fs.writeFileSync(path.join(root,'catalog.json'),output);
console.log('Lessons:',catalog.lessons.length,'Decks:',catalog.decks.length);
