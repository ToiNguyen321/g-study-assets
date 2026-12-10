import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {generateDailyContent} from './build-daily-content.mjs';
import {generatePublicPacks} from './build-learning-packs.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=p=>fs.readFileSync(path.join(root,p));

/** Match the app consumer's platform allowlist before publishing a Store destination. */
function storeUrl(value,platform){
  if(value===null||value===undefined)return value;
  assert(typeof value==='string'&&value.length<=500&&!/\s/.test(value),'Invalid Store URL');
  const allowed=platform==='android'
    ? /^https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.danik\.gstudy\.en(?:&(?:hl|gl)=[a-zA-Z_-]+)*$/.test(value)
    : /^https:\/\/apps\.apple\.com\/(?:[a-z]{2}\/)?app\/(?:[a-zA-Z0-9_-]+\/)?id[1-9][0-9]*$/.test(value);
  assert(allowed,'Invalid Store URL for '+platform);
  return value;
}

function appVersion(value){
  assert(typeof value==='string'&&value.length<=40&&/^\d+\.\d+(?:\.\d+)?$/.test(value)&&value.split('.').every(part=>Number.isSafeInteger(Number(part))),'Invalid app version');
  return value;
}
function versionAfter(a,b){
  const left=a.split('.').map(Number),right=b.split('.').map(Number);
  for(let i=0;i<3;i++){const difference=(left[i]??0)-(right[i]??0);if(difference)return difference>0;}
  return false;
}
/** Null version/build are editorial placeholders, never an advertised app release. */
function appRelease(value,platform){
  if(value===null)return null;
  assert(value&&typeof value==='object'&&!Array.isArray(value),'Invalid app release');
  const url=storeUrl(value.storeUrl,platform);
  assert(value.forceUpdate===undefined||typeof value.forceUpdate==='boolean','Invalid forceUpdate');
  const hasMinimum=value.minSupportedVersion!==undefined||value.minSupportedBuild!==undefined;
  const emptyMinimum=value.minSupportedVersion===null&&value.minSupportedBuild===null;
  if(value.latestVersion===null&&value.latestBuild===null){
    assert(value.forceUpdate!==true,'Unpublished app cannot require an update');
    assert(!hasMinimum||emptyMinimum,'Unpublished app cannot declare a minimum release');
    return null;
  }
  appVersion(value.latestVersion);
  assert(Number.isSafeInteger(value.latestBuild)&&value.latestBuild>0,'Invalid app build');
  assert(value.forceUpdate!==true||url,'Mandatory update needs a valid Store URL');
  let minimum={};
  if(hasMinimum){
    if(emptyMinimum)minimum={minSupportedVersion:null,minSupportedBuild:null};
    else{
      const version=appVersion(value.minSupportedVersion),build=value.minSupportedBuild;
      assert(Number.isSafeInteger(build)&&build>0&&build<=value.latestBuild,'Invalid minimum supported build');
      assert(!versionAfter(version,value.latestVersion),'Minimum version exceeds latest');
      minimum={minSupportedVersion:version,minSupportedBuild:build};
    }
  }
  assert(value.forceUpdate!==true||(hasMinimum&&!emptyMinimum),'Mandatory update needs an explicit minimum supported release');
  return {latestVersion:value.latestVersion,latestBuild:value.latestBuild,...(url===undefined?{}:{storeUrl:url}),...(value.forceUpdate===undefined?{}:{forceUpdate:value.forceUpdate}),...minimum};
}

export function build(config,bytes,previous=null,packs=[],dailyContent=undefined){
  assert.equal(config.schemaVersion,1);
  // T23 remains bundled-only until a reviewed remote catalog publication flow exists.
  // Omit the optional descriptor: do not advertise an empty pack or invent hashes.
  assert(config.studyReminders===undefined||config.studyReminders===null,
    'studyReminders must be null (bundled-only); remote publication is not configured');

  assert.deepEqual(Object.keys(config.app).sort(),['android','ios']);
  const app={ios:appRelease(config.app.ios,'ios'),android:appRelease(config.app.android,'android')};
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
  const result={schemaVersion:1,revision:previous?.revision??1,app,learningContent:{path:'learning-content/en-vi/catalog.json',catalogVersion:c.catalogVersion,byteLength:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),lessonCount:c.lessons.length,deckCount:c.decks.length},announcements:config.announcements};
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
