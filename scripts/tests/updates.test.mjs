import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from '../build-update-manifest.mjs';
const config={schemaVersion:1,revision:1,app:{ios:null,android:null},announcements:[]};
const catalog=Buffer.from(JSON.stringify({schemaVersion:1,catalogVersion:'0.1.0',targetLanguage:'en',explanationLanguage:'vi',lessons:[],decks:[]}));
test('counts and checksum',()=>{const m=build(config,catalog);assert.equal(m.learningContent.byteLength,catalog.length);assert.match(m.learningContent.sha256,/^[a-f0-9]{64}$/);assert.equal(m.learningContent.lessonCount,0)});
test('revision increments only on change',()=>{const m=build(config,catalog);assert.deepEqual(build(config,catalog,m),m);assert.equal(build(config,Buffer.concat([catalog,Buffer.from(' ')]),m).revision,2)});
test('internal rejected',()=>assert.throws(()=>build(config,Buffer.from(JSON.stringify({...JSON.parse(catalog),internalOnly:true})))));
test('invalid build rejected',()=>assert.throws(()=>build({...config,app:{ios:{latestVersion:'1.0.0',latestBuild:0},android:null}},catalog)));

const play='https://play.google.com/store/apps/details?id=com.danik.gstudy.en';
const apple='https://apps.apple.com/vn/app/gstudy-english/id123456789';
const withRelease=(platform,release)=>({...config,app:{...config.app,[platform]:release}});
test('unpublished placeholders keep both platforms null without changing the public revision',()=>{
  const previous=build(config,catalog);
  const pending={latestVersion:null,latestBuild:null,storeUrl:null};
  const editorial={...config,app:{ios:{...pending},android:{...pending,storeUrl:play}}};
  assert.deepEqual(build(editorial,catalog,previous),previous);
  assert.deepEqual(editorial.app.android,{...pending,storeUrl:play},'build must not mutate editable config');
});
for(const [platform,url] of [['ios',apple],['ios','https://apps.apple.com/app/id123456789'],['android',play],['android',play+'&hl=vi&gl=VN']]){
  test('publishes validated Store URL for '+platform+' '+url,()=>{
    const release={latestVersion:'1.0',latestBuild:1,storeUrl:url};
    assert.deepEqual(build(withRelease(platform,release),catalog).app[platform],release);
  });
}
test('legacy releases without Store URL and explicit missing URLs remain compatible',()=>{
  for(const platform of ['ios','android']){
    const release={latestVersion:'1.0.0',latestBuild:1};
    assert.deepEqual(build(withRelease(platform,release),catalog).app[platform],release);
    assert.deepEqual(build(withRelease(platform,{...release,storeUrl:null}),catalog).app[platform],{...release,storeUrl:null});
  }
});
test('changing only a Store URL increments public revision once',()=>{
  const first=withRelease('android',{latestVersion:'1.0',latestBuild:1,storeUrl:play});
  const previous=build(first,catalog);
  const edited=withRelease('android',{...first.app.android,storeUrl:play+'&hl=vi'});
  const next=build(edited,catalog,previous);
  assert.equal(next.revision,previous.revision+1);
  assert.equal(next.app.android.storeUrl,play+'&hl=vi');
  assert.deepEqual(build(edited,catalog,next),next);
});
for(const [platform,url] of [
  ['android',apple],['ios',play],
  ['android','https://play.google.com/store/apps/details?id=com.danik.gstudy'],
  ['android','https://play.google.com/store/apps/details?id=com.other.app'],
  ['android','https://play.google.com.evil.test/store/apps/details?id=com.danik.gstudy.en'],
  ['android','http://play.google.com/store/apps/details?id=com.danik.gstudy.en'],
  ['android',play+'&redirect=https://example.com'],['android',play+'\n'],
  ['ios','https://apps.apple.com@evil.test/app/id123456789'],
  ['ios','file:///private/store-link'],['ios',apple+'?redirect=evil'],['ios',apple+'#redirect'],
]){
  test('rejects unsafe '+platform+' Store URL '+JSON.stringify(url),()=>{
    assert.throws(()=>build(withRelease(platform,{latestVersion:'1.0',latestBuild:1,storeUrl:url}),catalog),/Invalid Store URL/);
    assert.throws(()=>build(withRelease(platform,{latestVersion:null,latestBuild:null,storeUrl:url}),catalog),/Invalid Store URL/);
  });
}
test('partially filled version/build cannot announce a release',()=>{
  for(const release of [
    {latestVersion:null,latestBuild:1,storeUrl:play},
    {latestVersion:'1.0',latestBuild:null,storeUrl:play},
    {latestVersion:'1.0',latestBuild:0,storeUrl:play},
  ])assert.throws(()=>build(withRelease('android',release),catalog));
});
test('mandatory release carries the force flag and a usable Store URL',()=>{
  const release={latestVersion:'2.0',latestBuild:2,storeUrl:play,forceUpdate:true,minSupportedVersion:'2.0',minSupportedBuild:2};
  assert.deepEqual(build(withRelease('android',release),catalog).app.android,release);
});
test('mandatory update cannot be published without release metadata and Store URL',()=>{
  for(const release of [
    {latestVersion:null,latestBuild:null,storeUrl:null,forceUpdate:true},
    {latestVersion:null,latestBuild:null,storeUrl:play,forceUpdate:true},
    {latestVersion:'2.0',latestBuild:2,storeUrl:null,forceUpdate:true},
    {latestVersion:'2.0',latestBuild:2,forceUpdate:true},
    {latestVersion:'2.0',latestBuild:2,storeUrl:play,forceUpdate:'true'},
  ])assert.throws(()=>build(withRelease('android',release),catalog));
});
test('disabling a mandatory policy is a revisioned change and repeated builds stay stable',()=>{
  const release={latestVersion:'2.0',latestBuild:2,storeUrl:play,forceUpdate:true,minSupportedVersion:'2.0',minSupportedBuild:2};
  const previous=build(withRelease('android',release),catalog);
  const edited=withRelease('android',{...release,forceUpdate:false});
  const next=build(edited,catalog,previous);
  assert.equal(next.revision,previous.revision+1);
  assert.equal(next.app.android.forceUpdate,false);
  assert.deepEqual(build(edited,catalog,next),next);
});
test('latest 1.0.2 keeps a separate minimum 1.0.1 and changing only that minimum revisions the policy once',()=>{
  const release={latestVersion:'1.0.2',latestBuild:3,storeUrl:play,forceUpdate:true,minSupportedVersion:'1.0.1',minSupportedBuild:2};
  const previous=build(withRelease('android',release),catalog);
  assert.deepEqual(previous.app.android,release);
  const edited=withRelease('android',{...release,minSupportedVersion:'1.0.0',minSupportedBuild:1});
  const next=build(edited,catalog,previous);
  assert.equal(next.revision,previous.revision+1);
  assert.equal(next.app.android.latestBuild,3);
  assert.equal(next.app.android.minSupportedBuild,1);
  assert.deepEqual(build(edited,catalog,next),next);
});
test('minimum must be a complete, bounded pair and a new mandatory config cannot omit it',()=>{
  const release={latestVersion:'1.0.2',latestBuild:3,storeUrl:play,forceUpdate:true,minSupportedVersion:'1.0.1',minSupportedBuild:2};
  for(const patch of [
    {minSupportedVersion:undefined,minSupportedBuild:undefined},
    {minSupportedVersion:null,minSupportedBuild:null},
    {minSupportedVersion:null},{minSupportedBuild:null},
    {minSupportedBuild:0},{minSupportedBuild:1.5},{minSupportedBuild:4},
    {minSupportedBuild:Number.MAX_SAFE_INTEGER+1},{minSupportedVersion:'1.0.10'},
    {minSupportedVersion:'1.0.9007199254740992'},
  ])assert.throws(()=>build(withRelease('android',{...release,...patch}),catalog));
  const optional={...release,forceUpdate:false,minSupportedVersion:null,minSupportedBuild:null};
  assert.deepEqual(build(withRelease('android',optional),catalog).app.android,optional);
  assert.equal(build(withRelease('ios',{...release,storeUrl:apple,latestVersion:'1.0.10',minSupportedVersion:'1.0.2'}),catalog).app.ios.minSupportedVersion,'1.0.2');
});


test('T23 null keeps bundled reminders and preserves the public manifest/revision',()=>{
  const previous=build(config,catalog);
  const editable={...config,studyReminders:null};
  const output=build(editable,catalog,previous);
  assert.deepEqual(output,previous);
  assert.equal(Object.hasOwn(output,'studyReminders'),false);
  assert.equal(editable.studyReminders,null,'do not mutate editorial config');
});
test('T23 rejects accidental remote activation without a publication flow',()=>{
  for(const value of [true,false,{},[],{path:'study-reminders/vi/v1.1.0.json'}]){
    assert.throws(()=>build({...config,studyReminders:value},catalog),/bundled-only/);
  }
});
