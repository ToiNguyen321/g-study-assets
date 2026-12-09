import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { repo, assert, normalize, hash, loadItems, validateItem, levels } from './lib/content.mjs';
export function shingles(text) {
  const words = normalize(text).split(' ');
  return [...new Set(Array.from({length:Math.max(1,words.length-4)}, (_,i) => hash(words.slice(i,i+5).join(' '))))];
}
export function similarity(a,b) {
  const right = new Set(b); const overlap = a.filter(v => right.has(v)).length;
  return overlap / (a.length + b.length - overlap || 1);
}
export function retiredContentIds() {
  const file=path.join(repo,'reports/content-rejections.json');
  if(!fs.existsSync(file)) return new Set();
  const record=JSON.parse(fs.readFileSync(file));
  assert(Array.isArray(record.items),'Invalid content rejection registry');
  for(const item of record.items) {
    assert(typeof item.id==='string' && item.id.startsWith('ext-'),'Retired item must have an expansion ID');
    assert(typeof item.reason==='string' && item.reason.trim(),'Retired item must have a rejection reason');
  }
  return new Set(record.items.map(item=>item.id));
}
export function validateAll(items = loadItems(), retired = retiredContentIds()) {
  const errors = [], warnings = [], counts = Object.fromEntries(levels.map(l => [l,{lessons:0,decks:0,entries:0}]));
  const baseline = JSON.parse(fs.readFileSync(path.join(repo,'schemas/legacy-inventory.json')));
  const ids = new Set([...baseline.lessons,...baseline.decks].map(x => x.id));
  const texts = new Map(baseline.lessons.map(l => [l.textHash,l.id]));
  const priorLessons = baseline.lessons.map(l => ({id:l.id,shingles:l.shingles}));
  const decks = new Map(baseline.decks.map(d => [d.contentHash,d.id]));
  const priorDecks = baseline.decks.map(d => ({id:d.id,terms:d.termHashes}));
  const examples = new Map(baseline.decks.flatMap(d => d.exampleHashes.map(h => [h,d.id])));
  for (const item of items) {
    const {x,kind,relative} = item, id = x[kind === 'lesson'?'lessonId':'deckId'];
    try {
      assert(!retired.has(id),`Rejected content ID must not be restored or reused: ${id}`);
      validateItem(x,kind);
      assert(!ids.has(id), `ID conflicts with existing inventory: ${id}`); ids.add(id);
      assert(path.basename(item.file) === `${id}-v${x.version}.json`, 'Filename must match ID/version');
      assert(path.basename(path.dirname(item.file)) === x.level.toLowerCase(), 'Level directory mismatch');
      if (kind === 'lesson') {
        const fingerprint = hash(normalize(x.sourceText));
        assert(!texts.has(fingerprint), `Duplicate text: ${texts.get(fingerprint)}`); texts.set(fingerprint,id);
        const current = shingles(x.sourceText);
        for (const prior of priorLessons) {
          const score = similarity(current,prior.shingles);
          assert(score < 0.72, `Near-duplicate lesson: ${prior.id} (${score.toFixed(2)})`);
          if (score >= 0.35) warnings.push({file:relative,check:'similarity',message:`Review overlap with ${prior.id}: ${score.toFixed(2)}`});
        }
        priorLessons.push({id,shingles:current}); counts[x.level].lessons++;
      } else {
        const termHashes = x.entries.map(e => hash(normalize(e.surfaceForm))).sort();
        const fingerprint = hash(termHashes.join('\n'));
        assert(!decks.has(fingerprint), `Duplicate deck term set: ${decks.get(fingerprint)}`); decks.set(fingerprint,id);
        for (const prior of priorDecks) {
          const score = similarity(termHashes,prior.terms);
          assert(score < 0.82, `Near-duplicate deck term set: ${prior.id}`);
          if (score >= 0.5) warnings.push({file:relative,check:'deck-overlap',message:`Review terms shared with ${prior.id}: ${score.toFixed(2)}`});
        }
        priorDecks.push({id,terms:termHashes});
        for (const e of x.entries) {
          const key = hash(normalize(e.surfaceForm)+'|'+normalize(e.example));
          assert(!examples.has(key), `Reused term/example pair from ${examples.get(key)}: ${e.surfaceForm}`); examples.set(key,id);
        }
        counts[x.level].decks++; counts[x.level].entries += x.entries.length;
      }
    } catch (error) { errors.push({file:relative,message:error.message}); }
  }
  return {schemaVersion:1,counts,files:items.length,errors,warnings,limits:['Automated translation-field and answer-reference checks do not establish language, semantic translation or answer correctness.','CEFR and language quality require editorial review; levels are editorial targets, not calibrated test results.','IPA is optional; present IPA must have source verification recorded by editorial review.']};
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const report = validateAll();
    if (process.argv.includes('--report')) {
      fs.mkdirSync(path.join(repo,'reports'),{recursive:true});
      fs.writeFileSync(path.join(repo,'reports/validation.json'),JSON.stringify(report,null,2)+'\n');
    }
    console.log(JSON.stringify(report,null,2));
    if (report.errors.length) process.exitCode = 1;
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
