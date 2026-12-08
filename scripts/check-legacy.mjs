import fs from 'node:fs';
import path from 'node:path';
import {repo,assert,hash,normalize} from './lib/content.mjs';
import {shingles} from './validate-content.mjs';
const i=process.argv.indexOf('--source'), directory=process.argv[i+1];
assert(i>0 && directory, 'Usage: node scripts/check-legacy.mjs --source /path/to/original/packs');
const expected=JSON.parse(fs.readFileSync(path.join(repo,'schemas/legacy-inventory.json')));
const actual={schemaVersion:1,sources:[],lessons:[],decks:[]};
for (const name of ['starter','full']) {
 const file=path.join(directory,`${name}-draft.json`),bytes=fs.readFileSync(file),pack=JSON.parse(bytes);
 actual.sources.push({name:`${name}-draft.json`,sha256:hash(bytes),byteLength:bytes.length});
 for (const l of pack.lessons) actual.lessons.push({id:l.lessonId,textHash:hash(normalize(l.sourceText)),shingles:shingles(l.sourceText)});
 for (const d of pack.decks) {
  const terms=d.entries.map(e=>hash(normalize(e.surfaceForm))).sort();
  actual.decks.push({id:d.deckId,termHashes:terms,contentHash:hash(terms.join('\n')),exampleHashes:d.entries.map(e=>hash(normalize(e.surfaceForm)+'|'+normalize(e.example)))});
 }
}
assert(JSON.stringify(actual)===JSON.stringify(expected),'Original packs or frozen duplicate inventory changed; review before updating the baseline');
console.log(`Original pack bytes unchanged; baseline verified: ${actual.lessons.length} lessons, ${actual.decks.length} decks`);
