const common = {
  goal: 'filter',
  operations: ['filter'],
  limit: 12000,
  conflict: false,
  evidence: true,
  shared: false,
  undo: true,
  fallbackRequired: true,
  fallback: '予算内の候補と、その条件を文章で一覧にします。',
  cooccurrence: 0,
};
const comparison = {...common, operations:['filter', 'compare']};
const confirmation = {...common, operations:['confirm']};
export const cases = [
  {id:'goal', name:'説明から予算の絞り込みへ', field:'goal', before:{...common, goal:'explain'}, after:common},
  {id:'operations', name:'比較操作を追加', field:'operations', before:common, after:comparison},
  {id:'shared', name:'共有状態を追加', field:'shared', before:common, after:{...common, shared:true}},
  {id:'missing-limit', name:'予算上限を削除', field:'limit', before:common, after:{...common, limit:null}},
  {id:'conflict', name:'矛盾する条件を追加', field:'conflict', before:common, after:{...common, conflict:true}},
  {id:'evidence', name:'判断の根拠を外す', field:'evidence', before:common, after:{...common, evidence:false}},
  {id:'fallback', name:'必須の文章代替を外す', field:'fallback', before:common, after:{...common, fallback:''}},
  {id:'undo', name:'確定操作の取消手段を外す', field:'undo', before:confirmation, after:{...confirmation, undo:false}},
  {id:'order', name:'操作順だけを反転', field:'operations', before:comparison, after:{...comparison, operations:['compare','filter']}},
  {id:'frequency', name:'参考の共起件数だけを増やす', field:'cooccurrence', before:common, after:{...common, cooccurrence:100}},
  {id:'zero', name:'上限を0円にする', field:'limit', before:common, after:{...common, limit:0}},
];
