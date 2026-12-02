'use strict';
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const root = require('node:path').resolve(__dirname,'../../..');
const git = (...args) => execFileSync('git',args,{cwd:root,encoding:'utf8'});
const base = process.env.EXPECTED_BASE || 'b3a3469c03ffad9d4d3af0a457a0e65941f80c4e';
const head = process.env.EXPECTED_HEAD || git('rev-parse','HEAD').trim();
for (const sha of [base,head]) assert.match(sha,/^[a-f0-9]{40}$/);
git('merge-base','--is-ancestor',base,head);
const stream = git('diff','--name-status','-z','--no-renames',base,head).split('\0');
assert.equal(stream.pop(),'');
assert.ok(stream.length>0&&stream.length%2===0,'unexpected or empty change set');
const paths=[];
for(let i=0;i<stream.length;i+=2){
 const [op,file] = stream.slice(i,i+2);
 assert.equal(op,'A','existing path changed: '+file);
 assert.ok(/^(?:docs\/research\/r2a\/|scripts\/research\/r2a\/)/.test(file) ||
  file==='.github/workflows/research-r2a.yml','unapproved changed path: '+file);
 paths.push(file);
}
console.log(JSON.stringify({base,head,tree:git('rev-parse',head+'^{tree}').trim(),onlyApprovedAdditions:true,paths},null,2));
