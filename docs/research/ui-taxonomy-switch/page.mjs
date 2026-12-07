import {candidateKey, loadCandidate, loadLegacy} from './data.mjs';

const el = id => document.getElementById(id);
const option = (value, text) => new Option(text, value);
const normalize = value => value.normalize('NFKC').trim().toLocaleLowerCase('ja');
const filters = {legacy: '', candidate: ''};
const names = {legacy: '既存R1 v1', candidate: '研究候補 J1（未採用）'};
let version = 'legacy';
let selected = null;
let legacy;
let candidate;

function node(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

function evidence(label, url) {
  const link = node('a', label);
  link.href = url;
  return link;
}

function aliasesFor(key) {
  return Object.entries(candidate.aliases).filter(([, target]) => target === key).map(([alias]) => alias);
}

function rowKeys(row) {
  return version === 'legacy' ? [row.legacyCategory] : candidate.byId.get(row.id).scopes.map(candidateKey);
}

function render() {
  const filter = filters[version];
  const query = normalize(el('query').value);
  const versionName = names[version];
  el('view').textContent = versionName;
  el('selection').setAttribute('aria-label', versionName + 'の展示IDと名前');
  const categories = [...new Set(legacy.rows.flatMap(rowKeys))].sort((a, b) => a.localeCompare(b, 'ja'));
  el('filter').replaceChildren(option('', '全分類'), ...categories.map(key => option(key, key)));
  el('filter').value = filter;
  const matchesSearch = row => {
    const names = version === 'legacy' ? [] : rowKeys(row).flatMap(aliasesFor);
    return [String(row.id), row.title ?? row.name, ...names].some(value => normalize(value).includes(query));
  };
  const matchesFilter = row => !filter || rowKeys(row).includes(filter);
  const visible = legacy.rows.filter(row => matchesSearch(row) && matchesFilter(row));
  el('summary').textContent = 'R1　171固有展示・11既存分類・700観測関係・UNKNOWN 743件' +
    (version === 'candidate' ? ' ／ J1　' + candidate.byId.size + '固有展示・' + candidate.scopeCount +
      '対応行・' + Object.keys(candidate.definitions).length + '候補定義' : '');
  el('count').textContent = visible.length + '展示' + (visible.length ? '' : '（該当なし）');
  el('selection').replaceChildren(...visible.map(row => option(row.id, '#' + row.id + '　' + (row.title ?? row.name))));
  el('selection').value = selected ?? '';
  const row = legacy.rows.find(row => row.id === selected);
  const outsideFilter = row && !matchesFilter(row);
  const outsideSearch = row && !matchesSearch(row);
  el('hidden-reason').hidden = !(outsideFilter || outsideSearch);
  el('hidden-reason').textContent = '選択中の展示 #' + selected + ' は' +
    [outsideFilter && '分類フィルター', outsideSearch && '検索語'].filter(Boolean).join('と') + 'で一覧から非表示です。';
  el('clear-filter').hidden = !outsideFilter;
  el('clear-query').hidden = !outsideSearch;
  const detail = el('detail');
  detail.replaceChildren();
  if (!row) {
    detail.append(node('p', '一覧から展示を選んでください。'));
    return;
  }
  detail.append(node('h3', '#' + row.id + '　' + (row.title ?? row.name)),
    node('p', '既存分類 ' + row.legacyCategory + ' ／ R1観測関係 ' + row.relations.length + '件'));
  if (version === 'legacy') {
    const source = row.source?.template;
    const partition = legacy.aggregate.sourcePartitions.find(part => row.id >= part.fromId && row.id <= part.toId);
    if (partition && source && Number.isSafeInteger(source.line)) detail.append(evidence(
      source.path + '#L' + source.line, 'https://github.com/tetsujisugimori-coder/intelligence-ui-museum/blob/' +
      partition.baseline + '/' + source.path + '#L' + source.line));
    return;
  }
  const lookup = candidate.byId.get(row.id);
  detail.append(node('p', '対応 ' + lookup.scopes.length + '行 ／ 製品対応 ' + lookup.catalog.provenance.productCorrespondence));
  const list = node('ul', '');
  for (const scope of lookup.scopes) {
    const key = candidateKey(scope);
    const item = node('li', '');
    item.append(node('h4', scope.scopeKey + ' ／ ' + key),
      node('p', scope.mappingStatus + '　' + scope.reason), node('p', scope.annotations));
    const aliases = aliasesFor(key);
    if (aliases.length) item.append(node('p', '別名（定義数に含めない） ' + aliases.join('、')));
    const definition = candidate.definitions[key];
    if (definition) item.append(node('p', definition.boundary.join(' ')));
    for (const source of scope.evidence) {
      const paragraph = node('p', '');
      paragraph.append(evidence(source.locator + ' ／ ' + new URL(source.url).pathname.split('/').slice(4).join('/').replace(/\//g, ' / '), source.url));
      item.append(paragraph);
    }
    list.append(item);
  }
  detail.append(list);
}

async function initialize() {
  try {
    legacy = await loadLegacy();
  } catch (error) {
    el('source-status').textContent = '既存R1 v1を表示できません — ' + error.message;
    return;
  }
  el('version').disabled = false;
  el('source-status').textContent = '既存R1 v1を照合済み。研究候補を検証しています。';
  render();
  el('version').onchange = () => {
    version = el('version').value;
    render();
  };
  el('query').oninput = render;
  el('filter').onchange = () => {
    filters[version] = el('filter').value;
    render();
  };
  el('selection').onchange = () => {
    selected = Number(el('selection').value);
    render();
  };
  el('clear-query').onclick = () => {
    el('query').value = '';
    render();
    el('query').focus();
  };
  el('clear-filter').onclick = () => {
    filters[version] = '';
    render();
    el('filter').focus();
  };
  try {
    candidate = await loadCandidate(legacy.rows);
    el('version').options[1].disabled = false;
    el('source-status').textContent = '固定版を照合済み。J1は未採用の研究候補です。';
  } catch (error) {
    el('source-status').textContent = '研究候補を無効化 — ' + error.message + '。既存R1 v1を利用できます。';
  }
}
initialize();
