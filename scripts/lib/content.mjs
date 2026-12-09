import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const repo = fileURLToPath(new URL('../../', import.meta.url));
export const levels = ['A1', 'A2', 'B1', 'B2', 'C1'];
export const normalize = s => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const hash = b => createHash('sha256').update(b).digest('hex');
export const wordCount = s => s.trim().split(/\s+/u).length;
export function containsTerm(text, term) {
  const base = normalize(term);
  const forms = new Set([base, ...['s','es','d','ed','ing'].map(s => base + s)]);
  // Recognize common spelling changes for links, without claiming to validate
  // English morphology or contextual grammar (those require editorial review).
  if (/[^aeiou]y$/.test(base)) {
    forms.add(base.slice(0,-1) + 'ies');
    forms.add(base.slice(0,-1) + 'ied');
  }
  if (/[^e]e$/.test(base)) forms.add(base.slice(0,-1) + 'ing');
  if (/[aeiou][bdgmnprt]$/.test(base)) {
    forms.add(base + base.at(-1) + 'ed');
    forms.add(base + base.at(-1) + 'ing');
  }
  const alternatives = [...forms].map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  return new RegExp(`(?:^| )(?:${alternatives})(?= |$)`, 'u').test(normalize(text));
}
export function assert(ok, message) { if (!ok) throw new Error(message); }
export function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).sort((a,b) => a.name.localeCompare(b.name)).flatMap(e => {
    assert(!e.isSymbolicLink(), `Symlink forbidden: ${dir}/${e.name}`);
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : p.endsWith('.json') ? [p] : [];
  });
}
const schemas = Object.fromEntries(['lesson','deck'].map(k => [k, JSON.parse(fs.readFileSync(path.join(repo, `schemas/${k}.schema.json`)))]));
// Implements only the keywords used by our checked-in schemas; fail on unsupported keywords.
export function schemaCheck(value, schema, root = schema, at = '$') {
  const supported = new Set(['$schema','$id','$defs','$ref','type','enum','const','required','properties','additionalProperties','items','minItems','maxItems','minLength','minimum','pattern']);
  for (const key of Object.keys(schema)) assert(supported.has(key), `Unsupported schema keyword: ${key}`);
  if (schema.$ref) {
    assert(schema.$ref.startsWith('#/$defs/'), 'Only local definitions supported');
    return schemaCheck(value, root.$defs[schema.$ref.slice(8)], root, at);
  }
  if (schema.type) {
    const types = [].concat(schema.type);
    assert(types.some(t => t === 'null' ? value === null : t === 'array' ? Array.isArray(value) : t === 'integer' ? Number.isSafeInteger(value) : t === 'object' ? value !== null && typeof value === 'object' && !Array.isArray(value) : typeof value === t), `${at}: expected ${types}`);
  }
  if (schema.enum) assert(schema.enum.includes(value), `${at}: invalid enum`);
  if ('const' in schema) assert(value === schema.const, `${at}: invalid constant`);
  if (typeof value === 'string') {
    if (schema.minLength) assert(value.trim().length >= schema.minLength, `${at}: empty string`);
    if (schema.pattern) assert(new RegExp(schema.pattern, 'u').test(value), `${at}: pattern mismatch`);
  }
  if (typeof value === 'number' && 'minimum' in schema) assert(value >= schema.minimum, `${at}: below minimum`);
  if (Array.isArray(value)) {
    if ('minItems' in schema) assert(value.length >= schema.minItems, `${at}: too few items`);
    if ('maxItems' in schema) assert(value.length <= schema.maxItems, `${at}: too many items`);
    if (schema.items) value.forEach((v,i) => schemaCheck(v,schema.items,root,`${at}[${i}]`));
  }
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    for (const k of schema.required ?? []) assert(Object.hasOwn(value,k), `${at}: missing ${k}`);
    for (const [k,v] of Object.entries(value)) {
      if (schema.properties?.[k]) schemaCheck(v,schema.properties[k],root,`${at}.${k}`);
      else assert(schema.additionalProperties !== false, `${at}: unexpected ${k}`);
    }
  }
}
function unique(values, name) { assert(new Set(values).size === values.length, `Duplicate ${name}`); }
function vietnamese(s, at) {
  // Valid Vietnamese can contain no diacritics ("cam", "tai nghe").
  // Language and semantic fidelity are established by editorial review.
  assert(typeof s === 'string' && /\p{L}/u.test(s) && s.trim().length > 0 && !/^(?:TODO|TBD|translation|nghĩa)$/iu.test(s.trim()), `${at}: missing Vietnamese text`);
}
export function validateItem(x, kind) {
  schemaCheck(x, schemas[kind]);
  const id = x[kind === 'lesson' ? 'lessonId' : 'deckId'];
  unique(x.topicIds, 'topics');
  const p = x.provenance;
  if (p.reviewStatus !== 'draft') {
    assert(typeof p.reviewer === 'string' && p.reviewer.trim(), 'Missing reviewer');
    assert(/^\d{4}-\d{2}-\d{2}$/.test(p.reviewedAt ?? ''), 'Missing review date');
  }
  if (p.releaseEligible) assert(releaseAllowed(x), 'Release asserted without confirmed rights, license and review');
  const words = kind === 'lesson' ? x.suggestedWords : x.entries;
  unique(words.map(w => normalize(w.surfaceForm)), 'terms within item');
  for (const w of words) {
    vietnamese(w.meaning, 'meaning'); vietnamese(w.exampleTranslation, 'exampleTranslation');
    assert(normalize(w.exampleTranslation) !== normalize(w.example), 'Example translation copied from English');
    assert(containsTerm(w.example,w.surfaceForm), `Term absent from example: ${w.surfaceForm}`);
    if (w.phonetic != null) {
      assert(w.phoneticLocale === 'en-US' && /^\/.+\/$/u.test(w.phonetic), 'Invalid US IPA');
      const evidence = w.phoneticVerification;
      assert(evidence && typeof evidence === 'object', 'IPA requires verification evidence');
      assert(typeof evidence.sourceName === 'string' && evidence.sourceName.trim(), 'IPA source name missing');
      let source;
      try { source = new URL(evidence.sourceUrl); } catch { /* Rejected below. */ }
      assert(source?.protocol === 'https:' && !!source.hostname, 'IPA source URL must be HTTPS');
      assert(/^\d{4}-\d{2}-\d{2}$/.test(evidence.verifiedAt ?? ''), 'IPA verification date missing');
      assert(typeof evidence.verifiedBy === 'string' && evidence.verifiedBy.trim(), 'IPA verifier missing');
      assert(evidence.locale === 'en-US', 'IPA evidence must verify American English');
    }
  }
  if (kind === 'deck') {
    unique(x.entries.map(e => e.entryId), 'entry IDs');
    for (const e of x.entries) assert(e.entryId.startsWith(id + '-'), 'Entry ID outside namespace');
    return;
  }
  vietnamese(x.descriptionVi, 'descriptionVi');
  assert(x.wordCount === wordCount(x.sourceText), 'Incorrect wordCount (whitespace tokenizer)');
  unique(x.segments.map(s => s.segmentId), 'segment IDs');
  let end = 0;
  for (const s of x.segments) {
    assert(s.segmentId.startsWith(id+'-'), 'Segment ID outside namespace');
    assert(s.startOffset >= end && s.endOffset > s.startOffset && s.endOffset <= x.sourceText.length, 'Invalid UTF-16 range');
    assert(x.sourceText.slice(s.startOffset,s.endOffset) === s.text, 'UTF-16 slice differs');
    assert(!x.sourceText.slice(end,s.startOffset).trim(), 'Uncovered source text');
    // Prevent an offset splitting a UTF-16 surrogate pair.
    for (const n of [s.startOffset,s.endOffset]) assert(!(n > 0 && /[\uD800-\uDBFF]/.test(x.sourceText[n-1]) && /[\uDC00-\uDFFF]/.test(x.sourceText[n] ?? '')), 'Split surrogate pair');
    vietnamese(s.translationVi, 'translationVi');
    assert(normalize(s.translationVi) !== normalize(s.text), 'Translation copied from English');
    end = s.endOffset;
  }
  assert(!x.sourceText.slice(end).trim(), 'Uncovered source tail');
  for (const w of words) {
    const s = x.segments.find(s => s.segmentId === w.sourceSegmentId);
    assert(s && containsTerm(s.text,w.surfaceForm), `Word not in linked segment: ${w.surfaceForm}`);
  }
  unique(x.quiz.map(q => q.itemId), 'quiz IDs');
  const optionIds = [];
  for (const q of x.quiz) {
    assert(q.itemId.startsWith(id+'-'), 'Question ID outside namespace');
    unique(q.options.map(o => o.optionId), 'option IDs');
    unique(q.options.map(o => normalize(o.text)), 'option text');
    assert(q.options.filter(o => o.optionId === q.correctOptionId).length === 1, 'Invalid answer key');
    assert(q.options.every(o => o.optionId.startsWith(q.itemId+'-')), 'Option ID outside namespace');
    vietnamese(q.rationaleVi, 'rationaleVi');
    optionIds.push(...q.options.map(o => o.optionId));
  }
  unique(optionIds, 'option IDs across quiz');
}
export function releaseAllowed(x) {
  const p = x.provenance;
  return p?.releaseEligible === true && p.rightsStatus === 'confirmed' && typeof p.license === 'string' && !!p.license.trim() && ['ai-reviewed','approved'].includes(p.reviewStatus) && !!p.reviewer && !!p.reviewedAt;
}
export function loadItems() {
  return ['drafts/learning-content/en-vi','learning-content/en-vi'].flatMap(base => ['lessons','decks'].flatMap(plural => walk(path.join(repo,base,plural)).map(file => {
    const bytes = fs.readFileSync(file);
    return {file, relative:path.relative(repo,file).split(path.sep).join('/'), kind:plural === 'lessons'?'lesson':'deck', bytes, x:JSON.parse(bytes.toString('utf8'))};
  })));
}
export function catalogEntry(item, root) {
  const {x,kind,bytes,file} = item;
  return { [kind === 'lesson' ? 'lessonId' : 'deckId']: x[kind === 'lesson' ? 'lessonId' : 'deckId'], version:x.version, level:x.level, title:x.title, topicIds:x.topicIds,
    ...(kind === 'lesson' ? {descriptionVi:x.descriptionVi, wordCount:x.wordCount} : {entryCount:x.entries.length}),
    download:{path:path.relative(root,file).split(path.sep).join('/'), byteLength:bytes.length, sha256:hash(bytes)} };
}
