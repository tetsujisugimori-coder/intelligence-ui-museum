import {cases} from './cases.mjs';
import {alternatives, evaluate, reasons, version} from './rules.mjs';

const byId = id => document.getElementById(id);
const states = {select:'選択', reject:'不採用', hold:'保留'};
const labels = {
  goal:'目的', operations:'操作', shared:'共有状態', limit:'予算上限',
  conflict:'矛盾', evidence:'根拠', fallback:'文章代替', undo:'取消手段', cooccurrence:'参考の共起件数',
};
const values = {explain:'概算を説明', filter:'候補を絞る', compare:'条件を比較', confirm:'候補を確定'};
const describe = value => Array.isArray(value) ? value.map(describe).join('、')
  : value === null || value === '' ? '未設定'
    : typeof value === 'boolean' ? (value ? 'あり' : 'なし')
      : values[value] ?? String(value);
const selector = byId('case');
for (const item of cases) selector.add(new Option(item.name,item.id));
const selected = () => cases.find(item => item.id === selector.value);
const resultText = result => alternatives[result.id] + ' ' + states[result.state] + ' · ' + reasons[result.reason];
function entry(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}
function render(side, input) {
  const details = entry('p','架空資料 ' + selected().id + '／規則 ' + version);
  const budget = entry('p','予算上限 ' + (input.limit === null ? '未設定' : input.limit + '円'));
  const fallback = entry('p','文章代替　' + describe(input.fallback));
  const list = document.createElement('ul');
  for (const result of evaluate(input)) {
    const row = entry('li',resultText(result) + ' [' + result.reason + ']');
    row.dataset.state = result.state;
    list.append(row);
  }
  byId(side).replaceChildren(details,budget,fallback,list);
}
function update() {
  const {before, after, field} = selected();
  byId('change').textContent = labels[field] + '　' + describe(before[field]) + ' → ' + describe(after[field]);
  render('before',before);
  render('after',after);
  byId('event-output').textContent = '記録なし';
  byId('result').textContent = '再評価なし';
  byId('reevaluate').disabled = true;
}
selector.addEventListener('change',update);
byId('event').addEventListener('click',() => {
  byId('event-output').textContent = '模擬イベント CONDITION_CHANGED（' + selected().id + '）';
  byId('reevaluate').disabled = false;
});
byId('reevaluate').addEventListener('click',() => {
  byId('result').textContent = evaluate(selected().after).map(resultText).join('／');
});
update();
