import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {validateItem,releaseAllowed} from './lib/content.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const safePath=p=>typeof p==='string'&&/^[a-zA-Z0-9_./-]+\.json$/.test(p)&&!p.startsWith('/')&&p.split('/').every(v=>v&&v!=='.'&&v!=='..');

/** Pure deterministic pack build. Only exact verified public catalog members may enter a pack. */
export function buildPacks(catalogBytes,readItem){
  const catalog=JSON.parse(catalogBytes);
  assert.equal(catalog.schemaVersion,1);
  assert.equal(catalog.targetLanguage,'en');
  assert.equal(catalog.explanationLanguage,'vi');
  assert(!catalog.internalOnly&&catalog.releaseEligible!==false);
  const catalogSha256=digest(catalogBytes), entries=[], seen=new Set();
  for(const kind of ['lesson','deck']){
    assert(Array.isArray(catalog[kind==='lesson'?'lessons':'decks']));
    for(const item of catalog[kind==='lesson'?'lessons':'decks']){
      const id=item[kind==='lesson'?'lessonId':'deckId'], key=kind+':'+id;
      assert(typeof id==='string'&&/^[a-z0-9-]{1,100}$/.test(id)&&!seen.has(key));
      seen.add(key);
      assert(Number.isSafeInteger(item.version)&&item.version>0);
      assert(['A1','A2','B1','B2','C1'].includes(item.level));
      assert(safePath(item.download?.path));
      const bytes=readItem(item.download.path);
      assert.equal(bytes.length,item.download.byteLength);
      assert.equal(digest(bytes),item.download.sha256);
      const payload=JSON.parse(bytes);
      validateItem(payload,kind);
      assert(releaseAllowed(payload));
      assert.equal(payload[kind==='lesson'?'lessonId':'deckId'],id);
      assert.equal(payload.version,item.version);
      assert.equal(payload.level,item.level);
      entries.push({kind,id,version:item.version,level:item.level,payloadBase64:bytes.toString('base64')});
    }
  }
  entries.sort((a,b)=>(a.kind+':'+a.id).localeCompare(b.kind+':'+b.id,'en'));
  const groups=[];
  for(const level of ['A1','A2','B1','B2','C1'])for(const kind of ['lesson','deck'])groups.push({level,kind,items:entries.filter(e=>e.level===level&&e.kind===kind)});
  groups.push({level:'all',kind:'all',items:entries});
  return groups.filter(g=>g.items.length).map(group=>{
    // One item per line permits bounded streaming decode in the app; payload bytes remain unmodified.
    const rows=group.items.map(({kind,id,version,payloadBase64})=>JSON.stringify({kind,id,version,payloadBase64}));
    const plain=Buffer.from('{"schemaVersion":1,"items":[\n'+rows.join(',\n')+'\n]}\n');
    assert(plain.length<=128*1024*1024,'Pack output exceeds cap');
    const compressed=gzipSync(plain,{level:9,mtime:0});
    // zlib writes a platform-specific OS byte in the gzip header. Normalize it
    // before hashing so macOS authoring and Linux CI publish identical bytes.
    compressed[9]=255;
    assert(compressed.length<=32*1024*1024,'Compressed pack exceeds cap');
    const sha256=digest(compressed), id=group.level.toLowerCase()+'-'+group.kind+'-'+sha256;
    return {descriptor:{id,level:group.level,kind:group.kind,path:'learning-content/en-vi/packs/'+id+'.json.gz',byteLength:compressed.length,sha256,uncompressedByteLength:plain.length,itemCount:group.items.length,catalogSha256},bytes:compressed};
  });
}

/** Preserve published immutable files. Check mode verifies every referenced artifact without writing. */
export function generatePublicPacks({check=false,repository=root}={}){
  const catalogPath=path.join(repository,'learning-content/en-vi/catalog.json');
  const catalogBytes=fs.readFileSync(catalogPath);
  const packs=buildPacks(catalogBytes,p=>fs.readFileSync(path.join(path.dirname(catalogPath),p)));
  for(const pack of packs){
    const destination=path.join(repository,pack.descriptor.path);
    if(fs.existsSync(destination))assert.deepEqual(fs.readFileSync(destination),pack.bytes,'Immutable pack was changed');
    else {
      assert(!check,'Referenced pack is missing');
      fs.mkdirSync(path.dirname(destination),{recursive:true});
      fs.writeFileSync(destination,pack.bytes,{flag:'wx'});
    }
  }
  return packs.map(p=>p.descriptor);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2);
  assert(args.length===0||(args.length===1&&args[0]==='--check'));
  console.log(JSON.stringify(generatePublicPacks({check:args.includes('--check')}),null,2));
}
