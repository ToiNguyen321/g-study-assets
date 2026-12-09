import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {generateDailyContent} from './build-daily-content.mjs';
import {generatePublicPacks} from './build-learning-packs.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=p=>fs.readFileSync(path.join(root,p));
export function build(config,bytes,previous=null,packs=[],dailyContent=undefined){
  assert.equal(config.schemaVersion,1);

  assert.deepEqual(Object.keys(config.app).sort(),['android','ios']);
  for(const a of Object.values(config.app)){
    if(a===null)continue;
    assert(/^\d+\.\d+\.\d+$/.test(a.latestVersion));
    assert(Number.isSafeInteger(a.latestBuild)&&a.latestBuild>0);
  }
  assert(Array.isArray(config.announcements)&&config.announcements.length<=100);
  const ids=new Set();
  for(const a of config.announcements){
    assert(typeof a.id==='string'&&/^[a-z0-9-]{1,80}$/.test(a.id)&&!ids.has(a.id));
    ids.add(a.id);
    assert(['news','app','learning-content'].includes(a.kind));
    assert(typeof a.publishedAt==='string'&&Number.isFinite(Date.parse(a.publishedAt)));
    for(const l of ['vi','en']){
      assert(typeof a[l]?.title==='string'&&a[l].title.length>0&&a[l].title.length<=120);
      assert(typeof a[l]?.message==='string'&&a[l].message.length>0&&a[l].message.length<=2000);
    }
  }
  const c=JSON.parse(bytes);
  assert.equal(c.schemaVersion,1);
  assert.equal(c.targetLanguage,'en');
  assert.equal(c.explanationLanguage,'vi');
  assert(!c.internalOnly&&c.releaseEligible!==false);
  assert(/^\d+\.\d+\.\d+$/.test(c.catalogVersion));
  assert(Array.isArray(c.lessons)&&Array.isArray(c.decks));
  const result={schemaVersion:1,revision:previous?.revision??1,app:config.app,learningContent:{path:'learning-content/en-vi/catalog.json',catalogVersion:c.catalogVersion,byteLength:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),lessonCount:c.lessons.length,deckCount:c.decks.length},announcements:config.announcements};
  if(packs.length)result.learningContent.packs=packs;
  if(dailyContent)result.dailyContent=dailyContent;
  if(previous){
    assert(Number.isSafeInteger(previous.revision)&&previous.revision>0);
    if(JSON.stringify(result)!==JSON.stringify(previous))result.revision++;
    assert(Number.isSafeInteger(result.revision));
  }
  return result;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2);
  assert(args.length===0||(args.length===1&&args[0]==='--check'));
  const dest=path.join(root,'updates/manifest.json');
  const previous=fs.existsSync(dest)?JSON.parse(fs.readFileSync(dest,'utf8')):null;
  const output=JSON.stringify(build(JSON.parse(read('updates/config.json')),read('learning-content/en-vi/catalog.json'),previous,generatePublicPacks({check:args.includes('--check')}),generateDailyContent({check:args.includes('--check')})),null,2)+'\n';
  if(args.includes('--check'))assert.equal(fs.readFileSync(dest,'utf8'),output);
  else fs.writeFileSync(dest,output);
}
