export function exhibitUses(rows) {
  return rows.map(row => ({
    row,
    uses: new Map(row.relations.filter(([kind]) => kind === 'uses')
      .map(([, id, basis]) => [id, basis])),
  }));
}

export function scopeExhibits(exhibits, {category = '', visualize = ''} = {}) {
  return exhibits.filter(({row}) => (!category || row.legacyCategory === category)
    && (!visualize || row.classification.visualize.includes(visualize)));
}

export function pairCounts(exhibits) {
  const counts = new Map();
  for (const {uses} of exhibits) {
    const ids = [...uses.keys()].sort();
    for (const [index, first] of ids.entries()) {
      for (const second of ids.slice(index + 1)) {
        const key = pairKey(first, second);
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
  }
  return counts;
}

export function pairKey(first, second) {
  return [first, second].sort().join('|');
}

export function matchingExhibits(exhibits, selection) {
  const distinct = [...new Set(selection)];
  return distinct.length < 2 ? []
    : exhibits.filter(({uses}) => distinct.every(id => uses.has(id)));
}
