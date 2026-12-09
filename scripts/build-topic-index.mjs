// Internal editorial aid: inspect existing scenarios before drafting a new one.
// This index exposes text and must remain local, like all other reports.
import fs from 'node:fs';
import path from 'node:path';
import {repo,loadItems,hash} from './lib/content.mjs';
const rows=loadItems().filter(i=>i.kind==='lesson').map(({x,relative,bytes})=>({
 id:x.lessonId,level:x.level,title:x.title,path:relative,sha256:hash(bytes),
 opening:x.segments[0].text,ending:x.segments.at(-1).text,
 focus:x.suggestedWords.map(w=>w.surfaceForm)
}));
fs.mkdirSync(path.join(repo,'reports'),{recursive:true});
fs.writeFileSync(path.join(repo,'reports/reading-topic-index.jsonl'),rows.map(r=>JSON.stringify(r)).join('\n')+'\n');
console.log(`Internal topic index: ${rows.length} readings. Search titles/openings/endings; this does not certify semantic uniqueness.`);
