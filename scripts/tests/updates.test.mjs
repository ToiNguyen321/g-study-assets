import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from '../build-update-manifest.mjs';
const config={schemaVersion:1,revision:1,app:{ios:null,android:null},announcements:[]};
const catalog=Buffer.from(JSON.stringify({schemaVersion:1,catalogVersion:'0.1.0',targetLanguage:'en',explanationLanguage:'vi',lessons:[],decks:[]}));
test('counts and checksum',()=>{const m=build(config,catalog);assert.equal(m.learningContent.byteLength,catalog.length);assert.match(m.learningContent.sha256,/^[a-f0-9]{64}$/);assert.equal(m.learningContent.lessonCount,0)});
test('revision required',()=>{const m=build(config,catalog);assert.throws(()=>build(config,Buffer.concat([catalog,Buffer.from(' ')]),m));assert.equal(build({...config,revision:2},catalog,m).revision,2)});
test('internal rejected',()=>assert.throws(()=>build(config,Buffer.from(JSON.stringify({...JSON.parse(catalog),internalOnly:true})))));
test('invalid build rejected',()=>assert.throws(()=>build({...config,app:{ios:{latestVersion:'1.0.0',latestBuild:0},android:null}},catalog)));
