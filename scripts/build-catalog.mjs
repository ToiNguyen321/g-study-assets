import fs from 'node:fs';
import path from 'node:path';
import { repo, assert, loadItems, releaseAllowed, catalogEntry, hash } from './lib/content.mjs';
import { validateAll } from './validate-content.mjs';
const args = process.argv.slice(2);
assert(args.every(a => ['--internal','--check'].includes(a) || /^\d+\.\d+\.\d+(?:-[a-z0-9.]+)?$/.test(a)), 'Unknown catalog argument');
const requestedVersion = args.find(a => !a.startsWith('--'));
const internal = args.includes('--internal');
const root = path.join(repo, internal ? 'drafts/learning-content/en-vi' : 'learning-content/en-vi');
const items = loadItems();
const report = validateAll(items);
assert(!report.errors.length, JSON.stringify(report.errors,null,2));
const included = items.filter(item => internal ? item.relative.startsWith('drafts/') : item.relative.startsWith('learning-content/') && releaseAllowed(item.x));
// Omitting a file from the catalog does not make a file in the public tree private.
for (const item of items.filter(i => i.relative.startsWith('learning-content/'))) assert(releaseAllowed(item.x), `Unapproved file in public tree: ${item.relative}`);
const destination = path.join(root,'catalog.json');
const previous = fs.existsSync(destination) ? JSON.parse(fs.readFileSync(destination,'utf8')) : null;
const catalog = {schemaVersion:1,catalogVersion:requestedVersion ?? previous?.catalogVersion ?? '0.1.0',targetLanguage:'en',explanationLanguage:'vi',
  ...(internal ? {internalOnly:true,releaseEligible:false} : {}),
  lessons:included.filter(i => i.kind === 'lesson').map(i => catalogEntry(i,root)),
  decks:included.filter(i => i.kind === 'deck').map(i => catalogEntry(i,root))};
for (const e of [...catalog.lessons,...catalog.decks]) {
  assert(!path.isAbsolute(e.download.path) && !e.download.path.split('/').includes('..'), 'Unsafe download path');
  const b = fs.readFileSync(path.join(root,e.download.path));
  assert(b.length === e.download.byteLength && hash(b) === e.download.sha256, 'Checksum verification failed');
}
if (!internal && previous) {
  const changed = JSON.stringify({...previous,catalogVersion:catalog.catalogVersion}) !== JSON.stringify(catalog);
  const old = new Map([...previous.lessons,...previous.decks].map(e=>[(e.lessonId??e.deckId)+':'+e.version,e.download.sha256]));
  for (const e of [...catalog.lessons,...catalog.decks]) {
    const key=(e.lessonId??e.deckId)+':'+e.version;
    assert(!old.has(key)||old.get(key)===e.download.sha256,'Published item version changed: '+key);
  }
  if(changed && !requestedVersion){
    const parts=previous.catalogVersion.split('.').map(Number);
    assert(parts.length===3 && parts.every(Number.isSafeInteger),'Invalid previous catalog version');
    parts[2]++;
    catalog.catalogVersion=parts.join('.');
  }
  if(changed) assert(catalog.catalogVersion!==previous.catalogVersion,'Catalog version must change');
}
const output = JSON.stringify(catalog,null,2)+'\n';
if (args.includes('--check')) assert(fs.readFileSync(destination,'utf8') === output, 'Catalog out of date');
else { fs.mkdirSync(root,{recursive:true}); fs.writeFileSync(destination,output); }
console.log(`${internal?'Internal':'Public'} catalog: ${catalog.lessons.length} lessons, ${catalog.decks.length} decks`);
