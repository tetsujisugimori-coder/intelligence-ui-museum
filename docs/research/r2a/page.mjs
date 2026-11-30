import {loadCatalog} from './source.mjs';

const byId = id => document.getElementById(id);
const labelById = {
  'date-time': 'Date / Time',
};
const labelOf = id => Object.hasOwn(labelById, id) ? labelById[id] : id.split('-').map(word => word[0].toUpperCase() + word.slice(1)).join(' ');
const stateLabels = {
  SOURCE_REVIEWED: 'ソース確認済み', TEMPLATE_REVIEWED: 'テンプレート確認済み',
  SOURCE_READ: '教材ソースを確認', USE_CASE: 'R1の用途例',
  UNKNOWN: '未確認', NOT_TESTED: '未試験', 'N/A': '非該当', HYPOTHESIS: '研究上の仮説',
  STATIC_ONLY: '静的確認のみ', SOURCE_PROBED: 'ソース追試済み',
};
const elements = {
  summary: byId('summary'), list: byId('list'), detail: byId('detail'), status: byId('load-status'),
  query: byId('query'), observation: byId('observation'), sort: byId('sort'), cards: byId('components'),
  resultStatus: byId('result-status'), noResults: byId('no-results'),
};
let data = null;
let active = null;
const fallbackReady = 'R1カタログを確認しました。';
const gallery = new URL('../../../apps/v11/index.html', import.meta.url);
const ui = {
  factFields: [
    ['inputs', '入力データ'], ['outputs', '出力データ'], ['operations', '操作'], ['events', 'イベント'],
    ['state', '状態'], ['appropriate', '適用場面'], ['inappropriate', '制約（適さない場面）'],
    ['error', 'エラーの扱い'], ['humanOperationTest', '実際の人による操作試験'], ['aiConnection', '実AI接続'],
  ],
};

function node(tag, text, attrs = {}) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
  return el;
}
function announce(state, text) {
  elements.status.dataset.state = state;
  elements.status.textContent = text;
}
function displayRatio(hits, total) {
  return total === 0 ? '—（対象展示なし）' : `${(100 * hits / total).toFixed(1)}%`;
}
function linkFor(id) {
  const url = new URL(location.href);
  url.search = id ? `?component=${encodeURIComponent(id)}` : '';
  url.hash = '';
  return url;
}
function fromLocalCatalogPath(path) {
  return new URL(`../../../${path}`, import.meta.url);
}
function partStatus(id) {
  const references = data.index.byKind.basic[id];
  if (!references.length) return '観測0件・定義のみ';
  const statuses = new Set(references.map(exhibitId => data.index.exhibits[exhibitId].status));
  return '観測済み・' + [...statuses].sort().map(k => stateLabels[k]).join(' / ');
}
function buildCard({id, name, count}) {
  const card = node('li', undefined, {class: 'card', 'data-component-id': id});
  const title = node('h3');
  const link = node('a', name, {href: linkFor(id).href});
  link.addEventListener('click', e => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    history.pushState({r2aFromList: true}, '', linkFor(id));
    showURL(true);
  });
  title.append(link);
  const info = node('div', undefined, {class: 'row'});
  const usage = node('span');
  usage.append('利用展示 ', node('strong', count, {'data-usage': ''}), ' 件');
  info.append(usage, node('small', displayRatio(count, data.aggregate.exhibits), {'data-share': ''}));
  card.append(title, node('code', id), info, node('small', partStatus(id), {'data-observation-status': ''}));
  return card;
}
const simplify = value => value.normalize('NFKC').toLowerCase().trim();

function showList() {
  const {basic} = data.index.components;
  const filter = simplify(elements.query.value);
  const observation = elements.observation.value;
  const entries = Object.keys(basic).map(id => ({id, name: labelOf(id), count: data.aggregate.usage.basic[id]}))
    .filter(({id, name, count}) =>
      (!filter || simplify(id).includes(filter) || simplify(name).includes(filter)) &&
      (observation === 'all' || (observation === 'observed' ? count > 0 : count === 0)));
  const byName = (a, b) => a.name.localeCompare(b.name, 'en') || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  entries.sort(elements.sort.value === 'usage' ? (a, b) => b.count - a.count || byName(a, b) : byName);
  elements.cards.replaceChildren(...entries.map(buildCard));
  const definitions = data.aggregate.definitions.basic;
  elements.noResults.hidden = entries.length > 0 || definitions === 0;
  elements.resultStatus.textContent = definitions === 0 ? '基本部品の定義がありません。'
    : `${entries.length} / ${definitions} 部品を表示`;
}
function factsRow(dl, dt, dd, attrs = {}) {
  dl.append(node('dt', dt));
  const value = node('dd', typeof dd === 'string' ? dd : undefined, attrs);
  if (dd instanceof Node) value.append(dd);
  dl.append(value);
}
function valueWithStatus(fact) {
  const value = fact.value === null ? '' : `${fact.value} ・ `;
  return `${value}${fact.status}（${stateLabels[fact.status] ?? fact.status}）`;
}
function appendSource(parent, name, source, observedAt) {
  const caption = `${name}：${source.path}${source.line ? `:${source.line}` : ''}`;
  const li = node('li');
  const target = fromLocalCatalogPath(source.path);
  if (source.elementId) target.hash = source.elementId;
  li.append(node('span', caption + ' '), node('a', '手元のファイルを開く', {href: target.href}));
  if (source.symbol) li.append(node('div', `シンボル: ${source.symbol}`));
  if (source.blobSha256) li.append(node('div', `固定時のSHA-256: ${source.blobSha256}`));
  if (observedAt) li.append(node('div', `固定観測元: ${observedAt}`));
  parent.append(li);
}
function exhibitNode(row, id) {
  const li = node('li', undefined, {'data-exhibit-id': row.id});
  const to = new URL(gallery);
  to.hash = `exhibit-${row.id}`;
  li.append(node('a', `${String(row.id).padStart(3, '0')} · ${row.name}`, {href: to.href}),
    node('span', ` · ${row.legacyCategory} · ${stateLabels[row.status]}`, {class: 'muted'}));
  const details = node('details');
  details.append(node('summary', 'この教材での観測と根拠'));
  const f = node('dl', undefined, {class: 'facts'});
  for (const [key, label] of ui.factFields) {
    const fact = row.implementation[key];
    factsRow(f, label, valueWithStatus(fact), {'data-confirmation-state': fact.status});
  }
  factsRow(f, '文章による代替', `${row.aiHypotheses.axes.textFallback} ・ HYPOTHESIS（研究上の仮説。公式仕様ではありません）`,
    {'data-confirmation-state': 'HYPOTHESIS'});
  factsRow(f, '共有キーの確認状態', row.binding.status === 'SOURCE_PROBED'
    ? `${row.binding.meaning} ・ SOURCE_PROBED（ソース追試済み）`
    : valueWithStatus(row.binding), {'data-confirmation-state': row.binding.status});
  factsRow(f, 'アクセシビリティの実行時確認', 'NOT_TESTED（未試験）', {'data-confirmation-state': row.accessibility.runtime});
  const tokens = row.implementation.componentTokens[`basic:${id}`];
  if (tokens?.length) factsRow(f, 'テンプレート中の部品根拠', tokens.join('、'));
  if (row.unknowns.length) factsRow(f, 'R1の未確認項目', row.unknowns.join('、'), {'data-confirmation-state': 'UNKNOWN'});
  details.append(node('h4', '展示の文脈（部品の一般仕様ではない）'), node('p', row.purpose), f);
  const sources = node('ul');
  const partition = data.catalog.meta.partitions.find(p => p.fromId <= row.id && row.id <= p.toId);
  appendSource(sources, '展示登録', row.source.registry, partition?.baseline);
  appendSource(sources, 'テンプレート', row.source.template, partition?.baseline);
  if (row.source.behavior) appendSource(sources, '動作', row.source.behavior, partition?.baseline);
  for (const key of Object.keys(row.source.dynamic ?? {}).sort())
    appendSource(sources, `動的根拠 ${key}`, row.source.dynamic[key], partition?.baseline);
  row.binding.anchors?.forEach(src => appendSource(sources, '共有キー', src, partition?.baseline));
  details.append(node('h4', 'R1の出典'), sources);
  li.append(details);
  return li;
}
function showDetail(id) {
  const component = data.index.components.basic[id];
  const ids = data.index.byKind.basic[id];
  const panel = node('div', undefined, {class: 'detail-panel'});
  panel.append(
    node('p', '基本部品の詳細', {class: 'kicker'}),
    node('h2', labelOf(id), {id: 'detail-title', tabindex: '-1'}),
    node('code', id),
  );
  const dl = node('dl', undefined, {class: 'facts'});
  factsRow(dl, 'R1の定義', component.definition);
  factsRow(dl, '確認状態', partStatus(id));
  factsRow(dl, '利用展示', `${ids.length}件 / ${data.aggregate.exhibits}件（${displayRatio(ids.length, data.aggregate.exhibits)}）`, {'data-detail-usage': ids.length});
  factsRow(dl, '定義の出典', node('a', 'R1 taxonomy.json', {href: '../r1/taxonomy.json'}));
  panel.append(dl, node('p', '用途・入力・出力・状態は、R1が記録した利用展示の文脈に限って示します。独立した部品仕様として補完していません。', {class: 'muted'}));
  const used = node('div', undefined, {class: 'detail-panel'});
  used.append(node('h3', '利用展示と観測記録'));
  if (!ids.length) used.append(node('p', 'この部品の利用展示は0件です。観測記録がないため、用途・振る舞い・文章代替をここで確定できません。'));
  else {
    used.append(node('p', 'リンクは既存展示室に移動します。ブラウザの「戻る」でこの部品詳細に戻れます。'));
    const list = node('ol', undefined, {id: 'detail-exhibits'});
    list.append(...ids.map(exhibitId => exhibitNode(data.index.exhibits[exhibitId], id)));
    used.append(list);
  }
  byId('detail-body').replaceChildren(panel, used);
}
function showURL(manageFocus = false) {
  if (!data) return;
  const old = active;
  const params = new URLSearchParams(location.search);
  const requested = params.get('component');
  active = requested && Object.hasOwn(data.index.components.basic, requested) ? requested : null;
  if (requested !== null && !active) {
    announce('ready', '指定した部品IDはこのカタログにありません。一覧から選び直してください。');
  } else {
    const empty = data.aggregate.exhibits === 0 || data.aggregate.definitions.basic === 0;
    announce(empty ? 'empty' : 'ready', empty ? '対象展示または部品定義が空のカタログです。' : fallbackReady);
  }
  elements.list.hidden = Boolean(active);
  elements.detail.hidden = !active;
  if (active) {
    showDetail(active);
    if (manageFocus) byId('detail-title').focus();
  } else if (manageFocus) {
    const previous = [...elements.cards.querySelectorAll('[data-component-id]')].find(el => el.dataset.componentId === old);
    (previous?.querySelector('a') ?? byId('list-title')).focus();
  }
}

function init(result) {
  data = result;
  const a = data.aggregate;
  const values = {
    'basic-definitions': a.definitions.basic, 'basic-observed': a.observedKinds.basic,
    'basic-zero': a.zeroBasicKinds, exhibits: a.exhibits,
    version: `v${a.catalogVersion}`, baseline: a.baseline,
    updated: data.update?.dateJST ?? 'UNKNOWN（更新日未確認）',
  };
  if (data.update) document.querySelector('[data-stat=updated]').title = `R1更新コミット: ${data.update.commit}`;
  for (const [key, value] of Object.entries(values)) document.querySelector(`[data-stat="${key}"]`).textContent = value;
  elements.summary.hidden = false;
  showList();
  showURL(new URLSearchParams(location.search).has('component'));
}
byId('filters').addEventListener('submit', e => e.preventDefault());
byId('filters').addEventListener('reset', e => {
  e.preventDefault();
  elements.query.value = '';
  elements.observation.value = 'all';
  elements.sort.value = 'usage';
  if (data) showList();
  elements.query.focus();
});
elements.query.addEventListener('input', () => { if (data) showList(); });
elements.observation.addEventListener('change', () => { if (data) showList(); });
elements.sort.addEventListener('change', () => { if (data) showList(); });
byId('list-back').addEventListener('click', e => {
  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  if (history.state?.r2aFromList) history.back();
  else {
    history.replaceState(null, '', linkFor(null));
    showURL(true);
  }
});
window.addEventListener('popstate', () => showURL(true));
loadCatalog().then(init).catch(error => {
  elements.summary.hidden = true;
  elements.list.hidden = true;
  elements.detail.hidden = true;
  announce('error', `R1カタログを表示できません。 ${error.message}`);
});
