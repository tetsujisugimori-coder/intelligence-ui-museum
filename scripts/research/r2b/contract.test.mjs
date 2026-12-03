import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {loadCatalog} from '../../../docs/research/r2a/source.mjs';
import {buildGraph, neighborhood, overview} from '../../../docs/research/r2b/graph.mjs';
const fromDisk = async url => new Response(readFileSync(url));
const input = await loadCatalog({fetcher:fromDisk});
const g=buildGraph(input);
const oracle=JSON.parse(execFileSync('python3',[fileURLToPath(new URL('./oracle.py',import.meta.url))],{encoding:'utf8'}));
const asEdges=graph=>Object.fromEntries([...graph.edges].map(([k,e])=>[k,e.evidence.map(x=>x.exhibit)]));
test('all pinned files, relation sets, directions, evidence, organized scopes',()=>{
  assert.deepEqual([...g.nodes.keys()].sort(),oracle.nodes);
  assert.deepEqual(asEdges(g),oracle.edges);
  assert.equal(Object.values(oracle.rows).reduce((a,b)=>a+b),input.aggregate.relations);
  assert.deepEqual(overview(g,{}).map(x=>x.category).sort(),oracle.categories);
  assert.equal(overview(g,{}).flatMap(x=>x.rows).length,171);
  assert.equal(oracle.aiObserved,6);
});
test('all centers and distances independently compared, both directions',()=>{
  for(const center of g.nodes.keys()) for(const depth of [1,2]){
    const state={center,depth,limit:999};
    const all=neighborhood(g,state);
    assert.deepEqual(all.nodes.map(n=>n.id).sort(),oracle.depths[center][depth-1],center);
    const have=new Set(all.nodes.map(n=>n.id));
    const wanted=Object.fromEntries(Object.entries(oracle.edges).filter(([key])=>key.split('|').slice(1).every(v=>have.has(v))));
    assert.deepEqual(asEdges({edges:new Map(all.edges.map(e=>[e.id,e]))}),wanted,center);
  }
});
test('shared-key retains separate probes and scoped evidence; no chart/table inference',()=>{
  const both=g.edges.get('shares-key|composite:chart|composite:table').evidence;
  assert.deepEqual(both.map(e=>[e.exhibit,e.basis,e.status,e.source.length]),[[132,'t.id','SOURCE_PROBED',2],[139,'r.id','SOURCE_PROBED',2]]);
  assert.ok(!g.edges.has('shares-key|composite:table|composite:chart'));
  const result=neighborhood(g,{center:'composite:table',kind:'shares-key',tag:'time'});
  assert.deepEqual(result.edges[0].evidence.map(e=>e.exhibit),[132]);
});
test('isolated Link and scoped empty, preserving UNKNOWN/NOT_TESTED/N/A',()=>{
  assert.equal(g.nodes.get('basic:link').observed,0);
  assert.equal(neighborhood(g,{center:'basic:link',depth:2}).edges.length,0);
  assert.equal(neighborhood(g,{center:'basic:link',category:'not-a-category'}).totalNodes,1);
  const row=g.rowById.get(1);
  assert.equal(row.binding.status,'N/A');
  assert.equal(row.implementation.aiConnection.status,'NOT_TESTED');
  assert.ok(row.unknowns.includes('error'));
});
test('bounded expansion counts, deterministic under source order change',()=>{
  const args={center:'basic:text',depth:2};
  const a=neighborhood(g,{...args,limit:8}),b=neighborhood(g,{...args,limit:16});
  assert.ok(a.totalNodes>a.nodes.length && b.nodes.length>a.nodes.length);
  assert.equal(a.totalEdges,b.totalEdges);
  assert.ok(a.totalRows>=a.rows);
  const reversed=structuredClone(input);
  reversed.catalog.rows.reverse();
  for(const r of reversed.catalog.rows)r.relations.reverse();
  const shape=r=>({...r,nodes:r.nodes.map(n=>[n.id,n.distance])});
  assert.deepEqual(shape(neighborhood(buildGraph(reversed),args)),shape(neighborhood(g,args)));
});
test('duplicate/unknown relation rejected at graph boundary',()=>{
  for(const bad of [['uses','basic:invented','static-template'],input.catalog.rows[0].relations[0],['unknown','basic:text','basic:button']]){
    const changed=structuredClone(input);
    changed.catalog.rows[0].relations.push(bad);
    assert.throws(()=>buildGraph(changed),/関係行/);
  }
});
test('hash gate rejects same-length changes to edges, evidence, key and inputs',async()=>{
  for(const [name,a,b] of [
    ['001-028.jsonl','"uses"','"lose"'],['001-028.jsonl','basic:button','basic:invalid'],['001-028.jsonl','"source-review"','"source-xeview"'],
    ['113-140.jsonl','"key":"t.id"','"key":"x.id"']
  ]){
    let used=false;
    await assert.rejects(loadCatalog({fetcher:async url=>{
      const bytes=readFileSync(url);
      if(!url.pathname.endsWith(name))return new Response(bytes);
      const original=bytes.toString();
      assert.ok(original.includes(a));
      used=true;
      return new Response(original.replace(a,b));
    }}),/SHA-256|バイト数/);
    assert.ok(used);
  }
});
test('reachability terminates with cycle/self-edge; source orientation retained',()=>{
  const edges=new Map(), nodes=new Map(), adjacency=new Map();
  for (const id of ['a','b','c']) {nodes.set(id,{id,label:id,level:'composite'});adjacency.set(id,[]);}
  for (const [from,to] of [['a','a'],['a','b'],['b','c'],['c','a']]){
    const id='contains|'+from+'|'+to;
    edges.set(id,{id,kind:'contains',from,to,evidence:[{exhibit:1}]});
    adjacency.get(from).push(id); if(from!==to)adjacency.get(to).push(id);
  }
  const found=neighborhood({edges,nodes,adjacency,rowById:new Map([[1,{}]]),index:{}},{center:'a',depth:2});
  assert.equal(found.nodes.length,3);
  assert.equal(found.edges.length,4);
});
