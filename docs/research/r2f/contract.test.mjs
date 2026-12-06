import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,score,eligible,start,transition} from './experiment.mjs';
test('正本と閾値',()=>{
  assert.deepEqual(fixture.map(x=>[x.id,x.amount,x.unit]),[['A',48000,'円'],['B',60000,'円'],['C',null,'円']]);
  assert.deepEqual([50000,60000,0].map(eligible),[['A'],['A','B'],[]]);
});
test('全一致・部分・不一致・未回答・対象外',()=>{
  const results=[['12000','不明'],['12001','不明'],['12000円','0'],['','不明']].map(values=>score('explain','text',values).status);
  assert.deepEqual(results,['PASS','PARTIAL','FAIL','NOT_TESTED']);
  assert.equal(score('confirm','figure',['70000','0']).status,'NOT_APPLICABLE');
  assert.equal(score('threshold','figure',['A','不明']).status,'PASS');
});
test('プレビュー・取消・明示確定と操作数',()=>{
  let state=transition(start(),'edit',0);
  state=transition(state,'preview');
  assert.deepEqual([state.committed,state.preview,state.sent,state.operations],[70000,0,0,2]);
  assert.equal(transition(state,'preview'),state);
  state=transition(state,'cancel');
  assert.deepEqual([state.committed,state.draft,state.sent,state.operations],[70000,70000,0,3]);
  state=transition(transition(transition(state,'edit',0),'preview'),'confirm');
  assert.deepEqual([state.committed,state.sent,state.operations],[0,1,6]);
  assert.equal(transition(state,'confirm'),state);
});
test('空・負・小数・プレビュー後の編集',()=>{
  let state=start();
  assert.equal(transition(state,'edit',-1),state);
  assert.equal(transition(state,'edit',0.5),state);
  state=transition(state,'edit',null);
  assert.equal(transition(state,'preview'),state);
  state=transition(transition(state,'edit',0),'preview');
  state=transition(state,'edit',60000);
  assert.equal(state.preview,null);
  assert.equal(transition(state,'confirm'),state);
});
