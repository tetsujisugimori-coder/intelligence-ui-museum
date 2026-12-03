import {loadCatalog} from '../r2a/source.mjs';
import {buildGraph, neighborhood, overview, compare} from './graph.mjs';
const $ = id => document.getElementById(id);
function el(tag, text, attrs = {}) {
  const result = document.createElement(tag);
  if (text !== undefined) result.textContent = text;
  for (const [key, value] of Object.entries(attrs)) result.setAttribute(key, value);
  return result;
}
function button(text, go, attrs = {}) {
  const result = el('button', text, {type:'button', ...attrs});
  result.addEventListener('click', go);
  return result;
}
function svg(tag, attrs) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}
const kinds = {uses:'利用', contains:'包含', 'shares-key':'共有キー'};
const nodeKinds = {basic:'基本部品', composite:'複合型UI', exhibit:'展示'};
const filters = ['category','tag','part','kind'];
const initial = {center:'exhibit:132', depth:1, limit:8, mode:'graph', zoom:100, category:'', tag:'', part:'', kind:''};
let graph;
let active;
let stack;
let detailEdge = null;
let lastPlot;
function read() {
  const q = new URLSearchParams(location.search);
  const state = {...initial};
  if (graph.nodes.has(q.get('center'))) state.center = q.get('center');
  if (q.get('depth') === '2') state.depth = 2;
  for (const [field, lo, hi] of [['limit',8,graph.nodes.size],['zoom',75,150]]) {
    const value = q.get(field);
    if (value && /^\d+$/.test(value)) state[field] = Math.max(lo, Math.min(hi, Number(value)));
  }
  if (['list','overview'].includes(q.get('mode'))) state.mode = q.get('mode');
  for (const field of filters) if ([...$(field).options].some(o => o.value === q.get(field))) state[field] = q.get(field);
  return state;
}
function apply(values, {track = false, focus, restore = false} = {}) {
  const next = {...active, ...values};
  if (track) {
    stack = stack.slice(0, 39);
    stack.unshift(active);
  }
  if (next.center !== active.center) detailEdge = null;
  active = next;
  const q = new URLSearchParams();
  for (const key of Object.keys(initial)) if (active[key] !== initial[key]) q.set(key, active[key]);
  const href = location.pathname + (q.size ? '?' + q : '');
  if (href !== location.pathname + location.search || track || restore) {
    history.pushState({stack}, '', href);
  }
  render();
  if (focus) $(focus).focus();
}
function choose(id) {
  apply({center:id, mode:active.mode === 'overview' ? 'graph' : active.mode, limit:8},
    {track:true, focus:'view-title'});
}
function chooseEdge(edge) {
  detailEdge = edge.id;
  renderDetail(edge);
  $('detail-title').focus();
}
const gallery = new URL('../../../apps/v11/index.html', import.meta.url);
const catalogLink = '../r2a/index.html';
const name = n => n.level === 'exhibit' ? `${n.row.id} · ${n.label}` : n.label;
function nodeButton(n, attrs = {}) {
  return button(name(n), () => choose(n.id), {'data-node':n.id,
    'aria-label':`${nodeKinds[n.level]} ${name(n)}を中心にする`,
    'aria-current':n.id === active.center ? 'true' : 'false', ...attrs});
}
function query() {
  const q = $('query').value.normalize('NFKC').trim().toLowerCase();
  const target = $('matches');
  target.replaceChildren();
  if (!q) return;
  const matched = [...graph.nodes.values()].filter(n => [n.id, name(n)]
    .some(value => value.normalize('NFKC').toLowerCase().includes(q)))
    .sort((a,b) => compare(a.level,b.level) || compare(name(a),name(b)));
  target.append(el('span', `${matched.length}件${matched.length > 12 ? '（先頭12件。語句を追加すると絞れます）' : ''}`, {role:'status'}));
  target.append(...matched.slice(0,12).map(n=>nodeButton(n)));
}
function linkExhibit(row, label = '既存展示を開く') {
  const href = new URL(gallery);
  href.hash = 'exhibit-' + row.id;
  return el('a', label, {href:href.href});
}
function renderDetail(edge) {
  const host = $('detail');
  host.replaceChildren();
  if (edge) {
    host.append(el('h3', `${kinds[edge.kind]} · ${name(graph.nodes.get(edge.from))} → ${name(graph.nodes.get(edge.to))}`),
      el('p', `R1の関係種別: ${edge.kind}／表示条件に合う根拠展示 ${edge.evidence.length} 件`));
    const list = el('ul');
    for (const ev of edge.evidence) {
      const row = graph.rowById.get(ev.exhibit);
      const li = el('li', undefined, {'data-exhibit':ev.exhibit,'data-status':ev.status});
      li.append(linkExhibit(row, `${row.id} · ${row.name}`), el('span', ` · ${ev.status} · ${ev.basis}`));
      if (ev.meaning) li.append(el('p', ev.meaning));
      const details = el('details');
      details.append(el('summary', '出典アンカー'));
      const sources = el('ul');
      for (const src of ev.source) sources.append(el('li', `${src.path}:${src.line} · ${src.symbol} · SHA-256 ${src.blobSha256}`));
      details.append(sources);
      li.append(details);
      list.append(li);
    }
    host.append(list, button('中心の詳細に戻る', () => {detailEdge = null; renderDetail(); $('detail-title').focus();}));
    return;
  }
  const n = graph.nodes.get(active.center);
  host.append(el('h3', name(n)), el('p', `${nodeKinds[n.level]} · ${n.id}`));
  if (n.level === 'exhibit') {
    const {row} = n;
    host.append(el('p', row.purpose), el('p', `${row.legacyCategory} · ${row.status}`),
      el('p', `Visualize: ${row.classification.visualize.join('、') || 'タグなし（空集合）'}`),
      el('p', `用途: ${row.classification.pattern.join('、') || 'タグなし'} ／ AI: ${row.classification.ai.join('、') || 'タグなし'}（分類タグ。直接の接続ではありません）`),
      el('p', `共有キー: ${row.binding.status}`), el('p', `実AI接続: ${row.implementation.aiConnection.status} ／ 実操作: ${row.implementation.humanOperationTest.status}`),
      el('p', `UNKNOWN: ${row.unknowns.join('、') || '0件'}`), linkExhibit(row));
  } else {
    host.append(el('p', n.definition), el('p', `R1の利用展示: ${n.observed} 件${!n.observed ? '（この正本では観測なし。製品仕様の否定ではありません）' : ''}`),
      el('a', 'R2-A 基本部品図鑑で確認', {href:catalogLink + (n.level === 'basic' ? '?component=' + encodeURIComponent(n.slug) : '')}));
  }
}
function edgeList(edges) {
  const label = el('h3', '関係と根拠へ進む');
  const list = el('ol', undefined, {class:'edge-list'});
  for (const e of edges) {
    const li = el('li');
    li.append(button(`${e.kind} · ${name(graph.nodes.get(e.from))} → ${name(graph.nodes.get(e.to))}（${e.evidence.length}件）`, () => chooseEdge(e),
      {'data-edge':e.id,'data-evidence':e.evidence.map(x=>x.exhibit).join(',')}));
    list.append(li);
  }
  return edges.length ? [label,list] : [el('p','表示条件に一致する関係はありません。')];
}
function plot(result) {
  const root = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  const scale = active.zoom / 100;
  const groups = [0,1,2].map(depth => result.nodes.filter(n => n.distance === depth)).filter(g => g.length);
  const unit = root * scale;
  const compact = document.documentElement.clientWidth <= 560;
  const w = (compact ? 8 : 11.4) * unit, h = 4.2 * unit, stepX = (compact ? 10.2 : 15.5) * unit, stepY = 5.45 * unit;
  const pad = (compact ? .55 : 1) * unit, longest = Math.max(1,...groups.map(g=>g.length));
  const width = 2*pad + (groups.length-1)*stepX + w, height = 2*pad + (longest-1)*stepY + h;
  const stage = el('div',undefined,{class:'stage',tabindex:'0',role:'region','aria-label':'周辺グラフ。必要に応じてスクロールできます'});
  const plane = el('div',undefined,{class:'plane',style:`width:${width}px;height:${height}px`});
  const drawing = svg('svg',{width,height,'aria-hidden':'true'});
  const defs = svg('defs',{});
  const mk = svg('marker',{id:'arrow',viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:7,markerHeight:7,orient:'auto'});
  mk.append(svg('path',{d:'M 0 0 L 10 5 L 0 10 z',fill:'var(--sub)'}));
  defs.append(mk); drawing.append(defs);
  const coords = new Map();
  groups.forEach((group, layer) => group.forEach((n,i) => {
    const x = pad + stepX*layer;
    const y = pad + stepY*i + (longest-group.length)*stepY/2;
    coords.set(n.id,[x,y]);
    const b = nodeButton(n,{class:'plot-node',title:name(n),style:`left:${x}px;top:${y}px;width:${w}px;height:${h}px;font-size:${unit}px`});
    b.replaceChildren(el('span',name(n),{class:'label'}),el('small',layer === 0 ? '中心' : `${layer}階層 · ${nodeKinds[n.level]}`));
    plane.append(b);
  }));
  for (const edge of result.edges) {
    const [xa,ya] = coords.get(edge.from), [xb,yb] = coords.get(edge.to);
    const a = ya+h/2, b = yb+h/2;
    const x = xa === xb || xa < xb ? xa+w : xa, y = xa === xb || xa > xb ? xb+w : xb;
    const mid = xa === xb ? x+.8*unit : (x+y)/2;
    const d = edge.from === edge.to ? `M${x} ${a} c${unit} -${unit} ${unit} ${unit} 0 ${unit/2}` :
      `M${x} ${a} C${mid} ${a} ${mid} ${b} ${y} ${b}`;
    drawing.append(svg('path',{d,'class':'plot-edge','marker-end':'url(#arrow)','data-id':edge.id,'data-kind':edge.kind,
      'data-evidence':edge.evidence.map(x=>x.exhibit).join(',')}));
  }
  plane.prepend(drawing);
  stage.append(plane);
  return stage;
}
function render() {
  for (const f of filters) $(f).value=active[f];
  $('depth').value=active.depth;
  $('back').disabled=stack.length===0;
  const isOverview = active.mode === 'overview';
  $('overall').textContent=isOverview?'周辺関係へ':'全体表示';
  $('overall').setAttribute('aria-pressed',isOverview);
  $('local-controls').hidden=isOverview;
  $('legend').hidden=active.mode !== 'graph';
  $('view-title').textContent=isOverview?'全体表示 · 展示分類':`周辺関係 · ${name(graph.nodes.get(active.center))}`;
  const host = $('projection');
  if (isOverview) {
    const groups=overview(graph,active);
    $('count').textContent=`分類 ${groups.length}件／展示 ${groups.reduce((n,g)=>n+g.rows.length,0)}件。分類を開いて展示を選べます。全体表示には展示分類とVisualizeのみを適用します。`;
    const cards=el('div',undefined,{class:'groups'});
    for (const {category,rows} of groups) {
      const card=el('details',undefined,{'data-category':category});
      card.append(el('summary',`${category} · ${rows.length}`));
      const ul=el('ul');
      for(const row of rows) {
        const li=el('li');li.append(nodeButton(graph.nodes.get('exhibit:'+row.id)));ul.append(li);
      }
      card.append(ul);cards.append(card);
    }
    host.replaceChildren(cards);
    lastPlot=undefined;
  } else {
    const result=neighborhood(graph,active);
    lastPlot=result;
    $('count').textContent=`ノード ${result.nodes.length}/${result.totalNodes}（省略 ${result.totalNodes-result.nodes.length}）・辺 ${result.edges.length}/${result.totalEdges}（省略 ${result.totalEdges-result.edges.length}）・元関係行 ${result.rows}/${result.totalRows}`;
    $('zoom').hidden=active.mode!=='graph';
    $('smaller').disabled=active.zoom<=75;
    $('larger').disabled=active.zoom>=150;
    $('zoom-value').textContent=active.zoom+'%';
    $('expand').disabled=result.totalNodes===result.nodes.length;
    $('collapse').disabled=active.limit<=8;
    $('view').textContent=active.mode==='graph'?'一覧へ':'グラフへ';
    const body=active.mode==='graph' ? plot(result) : el('div',undefined,{class:'node-list'});
    if(active.mode === 'list') body.append(...result.nodes.map(n=>nodeButton(n)));
    host.replaceChildren(body,...edgeList(result.edges));
  }
  renderDetail(lastPlot?.edges.find(e=>e.id===detailEdge));
}
function wire() {
  $('query').addEventListener('input',query);
  for(const field of filters) $(field).addEventListener('change',()=>apply({[field]:$(field).value,limit:8}));
  $('reset').onclick=()=>apply({category:'',tag:'',part:'',kind:'',limit:8});
  $('depth').onchange=()=>apply({depth:Number($('depth').value),limit:8});
  $('overall').onclick=()=>apply({mode:active.mode==='overview'?'graph':'overview'});
  $('view').onclick=()=>apply({mode:active.mode==='graph'?'list':'graph'});
  $('expand').onclick=()=>{const n=$('expand'); apply({limit:Math.min(graph.nodes.size,active.limit+8)}); if(n.disabled)$('collapse').focus();};
  $('collapse').onclick=()=>{apply({limit:8});$('expand').focus();};
  $('smaller').onclick=()=>apply({zoom:Math.max(75,active.zoom-25)});
  $('larger').onclick=()=>apply({zoom:Math.min(150,active.zoom+25)});
  $('back').onclick=()=>{const old=stack.shift(); if(old)apply(old,{restore:true,focus:'view-title'});};
  window.addEventListener('popstate',event=>{stack=event.state?.stack??[];active=read();detailEdge=null;render();$('view-title').focus();});
}
try {
  const data=await loadCatalog();
  graph=buildGraph(data);
  for(const key of Object.keys(graph.index.byCategory)) $('category').append(el('option',key,{value:key}));
  for(const [key,label] of Object.entries(data.catalog.taxonomy.visualize)) $('tag').append(el('option',`${key} · ${label}`,{value:key}));
  active=read();
  stack=history.state?.stack??[];
  wire();
  $('app').hidden=false;
  $('status').dataset.state=graph.nodes.size?'ready':'empty';
  $('status').textContent=`R1 v${graph.catalogVersion}を照合済み · 展示 ${data.aggregate.exhibits}件 · 元関係行 ${data.aggregate.relations}件`;
  if(graph.nodes.size) render(); else $('app').hidden=true;
} catch(error) {
  $('app').hidden=true;
  $('status').dataset.state='error';
  $('status').setAttribute('role','alert');
  $('status').textContent='検証エラー。図鑑を表示できません。'+error.message;
}
