import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {repo,assert,hash,walk,loadItems} from './lib/content.mjs';
export function checkReviewRecords(items, manifests) {
 const byPath=new Map(items.map(i=>[i.relative,i])), reviewed=new Set(), errors=[];
 for (const {file,record} of manifests) {
  try {
   assert(typeof record.reviewer==='string' && record.reviewer.trim(),'Missing reviewer identity');
   assert(/^\d{4}-\d{2}-\d{2}$/.test(record.reviewedAt??''),'Missing review date');
   assert(Array.isArray(record.items)&&record.items.length>0,'Empty review manifest');
   for (const r of record.items) {
    const item=byPath.get(r.path);
    assert(item,`Reviewed file missing from content inventory: ${r.path}`);
    assert(r.id===(item.x.lessonId??item.x.deckId),`Review ID mismatch: ${r.path}`);
    assert(r.sha256===hash(item.bytes),`Stale review checksum: ${r.path}`);
    assert(r.status==='passed'&&r.independent===true,`Review not independently passed: ${r.id}`);
    assert(typeof r.notes==='string' && r.notes.trim(),`Missing review notes: ${r.id}`);
    reviewed.add(r.path);
   }
  } catch(e) {errors.push({file,message:e.message});}
 }
 const unreviewed=items.filter(i=>(i.x.lessonId??i.x.deckId).startsWith('ext-')&&!reviewed.has(i.relative)).map(i=>i.relative);
 return {reviewedFiles:reviewed.size,unreviewedFiles:unreviewed.length,errors,unreviewed};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) {
 try {
  const manifests=walk(path.join(repo,'reports/editorial')).map(file=>({file:path.relative(repo,file),record:JSON.parse(fs.readFileSync(file))}));
  const report=checkReviewRecords(loadItems(),manifests);
  console.log(JSON.stringify(report,null,2));
  if(report.errors.length||(process.argv.includes('--require-all')&&report.unreviewedFiles))process.exitCode=1;
 } catch(e) {console.error(e.message);process.exitCode=1;}
}
