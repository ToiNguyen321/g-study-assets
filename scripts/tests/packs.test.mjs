import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {buildPacks,generatePublicPacks} from '../build-learning-packs.mjs';
import {build} from '../build-update-manifest.mjs';
import {repo} from '../lib/content.mjs';

const hash=b=>createHash('sha256').update(b).digest('hex');
function fixture(){
  const current=JSON.parse(fs.readFileSync(path.join(repo,'learning-content/en-vi/catalog.json')));
  const catalog={...current,lessons:[current.lessons[0]],decks:[current.decks[0]]}, files=new Map();
  for(const item of [...catalog.lessons,...catalog.decks])files.set(item.download.path,fs.readFileSync(path.join(repo,'learning-content/en-vi',item.download.path)));
  const before=catalog.lessons[0], old=JSON.parse(files.get(before.download.path));
  const id='ext-a1-r999', raw=JSON.stringify({...JSON.parse(JSON.stringify(old).replaceAll(old.lessonId,id)),level:'A1'});
  const bytes=Buffer.from(raw), relative='lessons/a1/'+id+'-v1.json';
  catalog.lessons.push({...before,lessonId:id,level:'A1',download:{path:relative,byteLength:bytes.length,sha256:hash(bytes)}});
  files.set(relative,bytes);
  return {catalog,files,bytes:()=>Buffer.from(JSON.stringify(catalog)),read:p=>{assert(files.has(p));return files.get(p);}};
}
test('packs are deterministic with exact per-level/kind/all membership and original UTF-8 bytes',()=>{
  const f=fixture(), packs=buildPacks(f.bytes(),f.read);
  assert.equal(packs.length,4);
  assert.deepEqual(buildPacks(f.bytes(),f.read),packs);
  for(const {descriptor:d,bytes} of packs){
    assert.equal(bytes[9],255,'gzip OS header must be platform independent');
    const plain=gunzipSync(bytes), envelope=JSON.parse(plain);
    assert.equal(hash(bytes),d.sha256);assert.equal(bytes.length,d.byteLength);
    assert.equal(plain.length,d.uncompressedByteLength);assert.equal(hash(f.bytes()),d.catalogSha256);
    assert.equal(envelope.schemaVersion,1);assert.equal(envelope.items.length,d.itemCount);
    const expected=[...f.catalog.lessons.map(x=>({kind:'lesson',id:x.lessonId,...x})),...f.catalog.decks.map(x=>({kind:'deck',id:x.deckId,...x}))].filter(x=>(d.level==='all'||x.level===d.level)&&(d.kind==='all'||x.kind===d.kind));
    assert.deepEqual(envelope.items.map(x=>x.kind+':'+x.id).sort(),expected.map(x=>x.kind+':'+x.id).sort());
    for(const item of envelope.items){
      const entry=expected.find(x=>x.id===item.id&&x.kind===item.kind);
      assert.deepEqual(Buffer.from(item.payloadBase64,'base64'),f.read(entry.download.path));
    }
  }
});
for(const kind of ['missing','hash','duplicate','draft','version','schema','path'])test('rejects '+kind+' before publishing descriptors',()=>{
  const f=fixture(), first=f.catalog.lessons[0];
  if(kind==='missing')f.files.delete(first.download.path);
  if(kind==='hash')f.files.set(first.download.path,Buffer.from('tampered'));
  if(kind==='duplicate')f.catalog.lessons.push(first);
  if(kind==='path')first.download.path='../outside.json';
  if(['draft','version','schema'].includes(kind)){
    const item=JSON.parse(f.read(first.download.path));
    if(kind==='draft'){item.provenance.releaseEligible=false;item.provenance.rightsStatus='pending-owner-confirmation';}
    if(kind==='version')item.version++;
    if(kind==='schema')item.segments[0].endOffset--;
    const bytes=Buffer.from(JSON.stringify(item));f.files.set(first.download.path,bytes);first.download.byteLength=bytes.length;first.download.sha256=hash(bytes);
  }
  assert.throws(()=>buildPacks(f.bytes(),f.read));
});
test('write/check preserves immutable artifacts and manifest revision changes once, not on repeat builds',()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'gstudy-pack-test-'));
  try{
    const f=fixture(), base=path.join(root,'learning-content/en-vi');
    fs.mkdirSync(base,{recursive:true});fs.writeFileSync(path.join(base,'catalog.json'),f.bytes());
    for(const [relative,bytes]of f.files){const file=path.join(base,relative);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,bytes);}
    assert.throws(()=>generatePublicPacks({repository:root,check:true}));
    const packs=generatePublicPacks({repository:root});
    assert.deepEqual(generatePublicPacks({repository:root,check:true}),packs);
    const config={schemaVersion:1,app:{ios:null,android:null},announcements:[]};
    const initial=build(config,f.bytes()), updated=build(config,f.bytes(),initial,packs);
    assert.equal(updated.revision,2);assert.deepEqual(build(config,f.bytes(),updated,packs),updated);
    assert.equal(updated.learningContent.packs.length,4);
    fs.writeFileSync(path.join(root,packs[0].path),'changed');
    assert.throws(()=>generatePublicPacks({repository:root}));
  }finally{fs.rmSync(root,{recursive:true,force:true});}
});
