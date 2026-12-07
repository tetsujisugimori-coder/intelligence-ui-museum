export const fixture = Object.freeze([
  Object.freeze({id:'A', amount:48000, unit:'円'}),
  Object.freeze({id:'B', amount:60000, unit:'円'}),
  Object.freeze({id:'C', amount:null, unit:'円'}),
]);
export const cases = {
  explain: {label:'値の説明', question:'AとBの差額（円）と、Cの費用（不明の場合は「不明」）を答えてください。', expected:['12000','不明']},
  threshold: {label:'閾値比較', question:'50,000円以下の候補と、Cが含まれない理由（不明／上限超過）を答えてください。', expected:['A','不明']},
  confirm: {label:'確定と取消', question:'プレビュー後に取り消した時点の確定上限（円）と、送信件数を答えてください。', expected:['70000','0']},
};
export const formatIds = ['text','figure','interactive'];
export const applicable = (key,format) => key !== 'confirm' || format === 'interactive';
export function score(key, format, values) {
  if (!applicable(key,format)) return {status:'NOT_APPLICABLE', facts:[]};
  if (values.some(value => value.trim() === '')) return {status:'NOT_TESTED',facts:[]};
  const facts = cases[key].expected.map((expected,i) => {
    const observed = values[i].trim();
    return {expected,observed,match:observed === expected};
  });
  const matches = facts.filter(fact=>fact.match).length;
  return {status: matches === facts.length ? 'PASS' : matches ? 'PARTIAL' : 'FAIL',facts};
}
export const eligible = limit => fixture.filter(x=>x.amount !== null && x.amount <= limit).map(x=>x.id);
export const start = () => ({committed:70000,draft:70000,preview:null,sent:0,operations:0,cancelObserved:false});
export function transition(state, action, value) {
  switch (action) {
    case 'edit':
      if (value !== null && (!Number.isSafeInteger(value) || value < 0 || value > 1000000)) return state;
      if (value === state.draft) return state;
      return {...state,draft:value,preview:null,operations:state.operations+1};
    case 'preview':
      if (state.draft === null || state.draft === state.committed || state.draft === state.preview) return state;
      return {...state,preview:state.draft,operations:state.operations+1};
    case 'cancel':
      if (state.draft === state.committed && state.preview === null) return state;
      return {...state,draft:state.committed,preview:null,operations:state.operations+1,
        cancelObserved:state.cancelObserved || (state.preview === 0 && state.committed === 70000 && state.sent === 0)};
    case 'confirm':
      if (state.preview === null) return state;
      return {...state,committed:state.preview,preview:null,sent:state.sent+1,operations:state.operations+1};
    default:
      return state;
  }
}
