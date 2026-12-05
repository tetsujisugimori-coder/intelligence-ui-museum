import {loadCatalog} from '../r2a/source.mjs';
import {exhibitUses, scopeExhibits, pairCounts, pairKey, matchingExhibits} from './model.mjs';

const byId = id => document.getElementById(id);
const el = (tag, value) => {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  return node;
};
const directions = {
  ArrowUp: [-1, 0], ArrowDown: [1, 0],
  ArrowLeft: [0, -1], ArrowRight: [0, 1],
};

async function start() {
  const {catalog, index} = await loadCatalog();
  const exhibits = exhibitUses(catalog.rows);
  const matrix = byId('matrix');
  const parts = ['basic', 'composite'].flatMap(level =>
    Object.keys(index.components[level]).sort().map(id => level + ':' + id));
  const label = key => {
    const [level, id] = key.split(':');
    return (level === 'basic' ? '基本 ' : '複合 ') + id;
  };
  for (const [control, values] of [
    ['category', Object.keys(index.byCategory)],
    ['visualize', Object.keys(index.byKind.visualize)],
  ]) {
    for (const value of values.sort()) byId(control).add(new Option(value, value));
  }

  let scope = [];
  let position = [0, 1];
  const checkboxes = new Map();
  for (const id of parts) {
    const field = el('input');
    field.type = 'checkbox';
    field.addEventListener('change', showEvidence);
    const wrapper = el('label');
    wrapper.append(field, label(id));
    byId('choices').append(wrapper);
    checkboxes.set(id, field);
  }

  function showEvidence() {
    const selected = parts.filter(id => checkboxes.get(id).checked);
    const target = byId('evidence');
    target.replaceChildren();
    if (selected.length < 2) {
      byId('count').textContent = '2部品以上を選択してください。';
      return;
    }
    const matches = matchingExhibits(scope, selected);
    byId('count').textContent = scope.length === 0 ? '絞り込みに該当する展示がありません。'
      : matches.length === 0 ? '0 / ' + scope.length + ' 展示。この資料では未観測です。'
      : matches.length + ' / ' + scope.length + ' 展示';
    for (const {row, uses} of matches) {
      const item = el('li');
      const link = el('a', '#' + row.id + ' ' + row.name);
      const center = el('a', '構成関係');
      const source = el('a', '固定資料');
      link.href = '../../../apps/v11/index.html#exhibit-' + row.id;
      center.href = '../r2b/index.html?center=' + encodeURIComponent('exhibit:' + row.id);
      const partition = Math.floor((row.id - 1) / 28) * 28 + 1;
      const pad = number => String(number).padStart(3, '0');
      source.href = '../r1/catalog/' + pad(partition) + '-' + pad(Math.min(partition + 27, exhibits.length))
        + '.jsonl';
      item.append(link, ' — ', selected.map(id => label(id) + '（' + uses.get(id) + '）').join('、'),
        ' ／ ', center, ' ／ ', source);
      target.append(item);
    }
  }

  function render() {
    scope = scopeExhibits(exhibits, {category: byId('category').value, visualize: byId('visualize').value});
    byId('status').textContent = '対象 ' + scope.length + ' / ' + exhibits.length + ' 展示';
    const counts = pairCounts(scope);
    const table = el('table');
    table.setAttribute('aria-describedby', 'matrix-help');
    table.append(el('caption', '組み合わせごとの展示件数'));
    const head = table.createTHead().insertRow();
    head.append(el('th', '部品'));
    for (const id of parts) {
      const cell = el('th', label(id));
      cell.scope = 'col';
      head.append(cell);
    }
    const rows = table.createTBody();
    for (const [rowIndex, first] of parts.entries()) {
      const row = rows.insertRow();
      const name = el('th', label(first));
      name.scope = 'row';
      row.append(name);
      for (const [columnIndex, second] of parts.entries()) {
        const cell = row.insertCell();
        if (first === second) {
          cell.textContent = '—';
          continue;
        }
        const count = counts.get(pairKey(first, second)) ?? 0;
        const button = el('button', count);
        button.type = 'button';
        button.tabIndex = position[0] === rowIndex && position[1] === columnIndex ? 0 : -1;
        button.dataset.seen = String(count > 0);
        button.setAttribute('aria-label', label(first) + ' と ' + label(second) + '、' + count + ' 件');
        button.addEventListener('click', () => {
          for (const [id, field] of checkboxes) field.checked = id === first || id === second;
          showEvidence();
          byId('selection-title').focus();
        });
        cell.append(button);
      }
    }
    const buttonAt = (row, column) => rows.rows[row]?.cells[column + 1]?.firstElementChild;
    table.addEventListener('focusin', event => {
      const button = event.target;
      if (button.tagName !== 'BUTTON') return;
      const row = button.closest('tr');
      const column = button.parentElement.cellIndex;
      if (button.tabIndex !== 0) {
        const previous = buttonAt(...position);
        if (previous) previous.tabIndex = -1;
        button.tabIndex = 0;
        position = [row.sectionRowIndex, column - 1];
      }

      // Native focus scrolling can leave the cell under a sticky heading.
      requestAnimationFrame(() => {
        if (document.activeElement !== button) return;
        const cell = button.getBoundingClientRect();
        const rowHeading = row.cells[0].getBoundingClientRect();
        const columnHeading = head.cells[column].getBoundingClientRect();
        const outlineMargin = 5;
        const visibleLeft = rowHeading.right + outlineMargin;
        const visibleRight = matrix.getBoundingClientRect().left + matrix.clientWidth - outlineMargin;
        if (cell.left < visibleLeft) {
          matrix.scrollLeft -= Math.ceil(visibleLeft - cell.left);
        } else if (cell.right > visibleRight) {
          matrix.scrollLeft += Math.ceil(cell.right - visibleRight);
        }
        if (cell.top < columnHeading.bottom + outlineMargin) {
          matrix.scrollTop -= Math.ceil(columnHeading.bottom + outlineMargin - cell.top);
        }
      });
    });
    table.addEventListener('keydown', event => {
      if (!Object.hasOwn(directions, event.key)
        || event.target.tagName !== 'BUTTON'
        || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      const [rowStep, columnStep] = directions[event.key];
      let [row, column] = position;
      do {
        row += rowStep;
        column += columnStep;
        const button = buttonAt(row, column);
        if (button) {
          button.focus();
          return;
        }
      } while (row >= 0 && row < parts.length && column >= 0 && column < parts.length);
    });
    matrix.replaceChildren(table);
    showEvidence();
  }

  byId('clear').addEventListener('click', () => {
    for (const field of checkboxes.values()) field.checked = false;
    showEvidence();
    checkboxes.values().next().value.focus();
  });
  byId('skip-matrix').addEventListener('click', event => {
    event.preventDefault();
    byId('selection-title').focus();
  });
  byId('category').addEventListener('change', render);
  byId('visualize').addEventListener('change', render);
  render();
  byId('app').hidden = false;
}

start().catch(error => {
  byId('status').textContent = '固定資料を読み込めません。' + error.message;
});
