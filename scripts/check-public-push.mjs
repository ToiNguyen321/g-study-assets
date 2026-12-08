import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {repo,assert,releaseAllowed,validateItem} from './lib/content.mjs';
export function checkChangedPath(file,readBlob) {
  assert(!file.startsWith('drafts/'), `Unreleased draft forbidden in public history: ${file}`);
  assert(!file.startsWith('scripts/authoring/'), `Authoring sources may embed unapproved content: ${file}`);
  assert(!file.startsWith('reports/'), `Private validation/editorial report forbidden in public history: ${file}`);
  if (/^learning-content\/en-vi\/(lessons|decks)\//.test(file)) {
    const x=JSON.parse(readBlob());
    assert(releaseAllowed(x), `Unapproved public content: ${file}`);
    validateItem(x,file.includes('/lessons/')?'lesson':'deck');
  }
  if (file === 'learning-content/en-vi/catalog.json') {
    const x=JSON.parse(readBlob());
    assert(!x.internalOnly, 'Internal catalog forbidden at public catalog path');
    for (const e of [...x.lessons,...x.decks]) assert(!e.download.path.includes('..') && !e.download.path.startsWith('/'), 'Unsafe catalog path');
  }
}
const git=(...args)=>execFileSync('git',args,{cwd:repo,encoding:'utf8'}).trim();
export function checkRange(local,remote) {
  assert(/^[a-f0-9]{40,64}$/.test(local), 'Expected local object ID');
  // Refuse first publication: requires an explicitly reviewed existing base.
  assert(/^[a-f0-9]{40,64}$/.test(remote) && !/^0+$/.test(remote),'Cannot establish a reviewed remote base for this push');
  const commits=git('rev-list',`${remote}..${local}`).split('\n').filter(Boolean);
  for (const commit of commits) {
    const files=git('diff-tree','--root','-m','--no-commit-id','--name-only','--diff-filter=ACMRT','-r',commit).split('\n').filter(Boolean);
    for (const file of files) checkChangedPath(file,()=>git('show',`${commit}:${file}`));
  }
  return commits.length;
}
if (process.argv[1] && import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    if (process.argv.includes('--range')) {
      const i=process.argv.indexOf('--range'), range=process.argv[i+1];
      assert(range?.includes('..'),'Usage: --range origin/main..HEAD');
      const [remote,local]=range.split('..');
      console.log(`Public push checked: ${checkRange(git('rev-parse',local),git('rev-parse',remote))} commits`);
    } else {
      const lines=fs.readFileSync(0,'utf8').trim().split('\n').filter(Boolean);
      for (const line of lines) {
        const [,local,,remote]=line.split(/\s+/);
        if (!/^0+$/.test(local)) checkRange(local,remote);
      }
    }
  } catch(e) {console.error(`PUSH BLOCKED: ${e.message}`);process.exitCode=1;}
}
