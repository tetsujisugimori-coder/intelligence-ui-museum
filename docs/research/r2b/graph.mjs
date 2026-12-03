export const types = Object.freeze(['uses', 'contains', 'shares-key']);
export const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
export const edgeId = (kind, from, to) => [kind, from, to].join('|');
const title = id => id === 'date-time' ? 'Date / Time' : id.replace(/(^|-)([a-z])/g, (_, gap, c) => (gap ? ' ' : '') + c.toUpperCase());
const tiers = ['basic', 'composite'];

// Takes only the R2-A verified catalog and common indexes. No synthesized edges.
export function buildGraph({catalog, index}) {
  const nodes = new Map();
  const edges = new Map();
  const adjacency = new Map();
  const rowById = new Map(catalog.rows.map(r => [r.id, r]));
  function add(node) {
    if (nodes.has(node.id)) throw new Error('重複ノード: ' + node.id);
    nodes.set(node.id, node);
    adjacency.set(node.id, []);
  }
  for (const level of tiers) for (const {id, definition} of Object.values(index.components[level])) {
    add({id: level + ':' + id, label: title(id), level, slug: id, definition,
      observed: index.byKind[level][id].length});
  }
  for (const row of catalog.rows) add({id: 'exhibit:' + row.id, label: row.name, level: 'exhibit', row});
  for (const row of catalog.rows) {
    const seen = new Set();
    for (const [kind, a, b] of row.relations) {
      const from = kind === 'uses' ? 'exhibit:' + row.id : a;
      const to = kind === 'uses' ? a : b;
      const key = edgeId(kind, from, to);
      if (!types.includes(kind) || !nodes.has(from) || !nodes.has(to) || seen.has(key)) {
        throw new Error('関係行を投影できません: ' + row.id + ' / ' + key);
      }
      seen.add(key);
      if (!edges.has(key)) {
        edges.set(key, {id: key, kind, from, to, evidence: []});
        adjacency.get(from).push(key);
        if (to !== from) adjacency.get(to).push(key);
      }
      edges.get(key).evidence.push({
        exhibit: row.id, status: kind === 'shares-key' ? row.binding.status : row.status,
        basis: kind === 'uses' ? b : kind === 'shares-key' ? row.binding.key : 'R1 contains',
        meaning: kind === 'shares-key' ? row.binding.meaning : null,
        source: kind === 'shares-key' ? row.binding.anchors :
          [row.source.dynamic?.[a] ?? row.source.template, ...(kind === 'contains' && row.source.dynamic?.[b] ? [row.source.dynamic[b]] : [])],
      });
    }
  }
  for (const edge of edges.values()) edge.evidence.sort((a, b) => a.exhibit - b.exhibit);
  for (const set of adjacency.values()) set.sort(compare);
  return {nodes, edges, adjacency, rowById, index, catalogVersion: catalog.meta.catalogVersion};
}

export function candidateRows(graph, {category = '', tag = ''} = {}) {
  const tagRows = tag ? new Set(graph.index.byKind.visualize[tag] ?? []) : null;
  const pool = category ? graph.index.byCategory[category] ?? [] : [...graph.rowById.keys()];
  return new Set(pool.filter(id => !tagRows || tagRows.has(id)));
}

export function neighborhood(graph, state) {
  if (!graph.nodes.has(state.center)) return {nodes: [], edges: [], totalNodes: 0, totalEdges: 0, rows: 0, totalRows: 0};
  const limit = Math.max(1, Math.min(graph.nodes.size, state.limit ?? 8));
  const depth = state.depth === 2 ? 2 : 1;
  const candidates = candidateRows(graph, state);
  const matched = new Map();
  function matching(key) {
    if (matched.has(key)) return matched.get(key);
    const edge = graph.edges.get(key);
    const evidence = edge.evidence.filter(record => candidates.has(record.exhibit));
    const excluded = (state.kind && state.kind !== edge.kind) || !evidence.length ||
      (state.part && [edge.from, edge.to].some(id => id !== state.center && !['exhibit', state.part].includes(graph.nodes.get(id).level)));
    const projected = excluded ? null : {...edge, evidence};
    matched.set(key, projected);
    return projected;
  }
  function reach(max) {
    const distance = new Map([[state.center, 0]]);
    for (let step = 1; step <= depth; step++) {
      const neighbors = new Set();
      for (const [node, at] of distance) if (at === step - 1) {
        for (const key of graph.adjacency.get(node)) {
          const edge = matching(key);
          if (!edge) continue;
          const next = edge.from === node ? edge.to : edge.from;
          if (!distance.has(next)) neighbors.add(next);
        }
      }
      const ordered = [...neighbors].sort((a,b) => compare(graph.nodes.get(a).level,graph.nodes.get(b).level)
        || compare(graph.nodes.get(a).label,graph.nodes.get(b).label) || compare(a,b));
      for (const id of ordered.slice(0, max)) distance.set(id, step);
    }
    const edges = new Map();
    for (const id of distance.keys()) for (const key of graph.adjacency.get(id)) {
      const edge = matching(key);
      if (edge && distance.has(edge.from) && distance.has(edge.to)) edges.set(key, edge);
    }
    return {nodes: [...distance].map(([id, at]) => ({...graph.nodes.get(id), distance: at})),
      edges: [...edges.values()].sort((a,b) => compare(a.id,b.id))};
  }
  const total = reach(Infinity);
  const shown = reach(limit);
  return {...shown, totalNodes: total.nodes.length, totalEdges: total.edges.length,
    rows: shown.edges.reduce((n,e) => n + e.evidence.length, 0),
    totalRows: total.edges.reduce((n,e) => n + e.evidence.length, 0)};
}

export function overview(graph, state) {
  const rows = candidateRows(graph, state);
  return Object.entries(graph.index.byCategory).map(([category, ids]) =>
    ({category, rows: ids.filter(id => rows.has(id)).map(id => graph.rowById.get(id))}))
    .filter(group => group.rows.length > 0);
}
