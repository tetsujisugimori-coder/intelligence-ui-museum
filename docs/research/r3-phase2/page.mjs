import {replay, run, version} from './lab.mjs';

const el = id => document.getElementById(id);
const yen = value => value.toLocaleString('ja-JP') + '円';
const actions = [];
let result = run();
let imported;
let importRequest = 0;
let savedPreview;
let sentEvent;

function render() {
  const {state, history} = result;
  const last = history.at(-1);
  el('status').textContent = last ? last.type + (last.reason ? ' — ' + last.reason : '') : '操作待ち';
  el('budget').value = state.draft;
  const facts = [
    ['下書き', yen(state.draft)], ['受理済み予算', yen(state.accepted)], ['revision', state.revision],
    ['受領／再評価', state.receipts + '／' + state.evaluations],
    ['確定候補', state.preview ? '未送信 ' + state.preview.eventId : 'なし'],
    ['次回答', state.next ? (state.next.choice ?? '判断保留') + ' — ' + state.next.reason : '未評価'],
  ];
  el('state').replaceChildren(...facts.flatMap(([term, description]) => {
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = term;
    dd.textContent = description;
    return [dt, dd];
  }));
  el('options').replaceChildren(...state.candidates.map(row => {
    const li = document.createElement('li');
    li.textContent = row.id + '　' + (row.cost === null ? '金額不明' : yen(row.cost) + '　' + row.status);
    return li;
  }));
  el('graph').replaceChildren(...state.candidates.map(row => {
    const bar = document.createElement('div');
    if (row.cost === null) {
      bar.textContent = row.id + ' 不明';
      return bar;
    }
    bar.className = row.status === '予算内' ? 'bar within' : 'bar';
    bar.style.setProperty('--width', (row.cost / 700) + '%');
    bar.textContent = row.id + ' ' + row.status;
    return bar;
  }));
  el('history').replaceChildren(...history.map(row => {
    const li = document.createElement('li');
    const reference = row.cause === null ? '' : ' ← #' + row.cause;
    const receipt = row.receipt ? '　' + row.receipt.eventId + '　rev ' + row.receipt.from + '→' + row.receipt.to + '　' + yen(row.receipt.value) : '';
    const detail = row.draft !== undefined ? yen(row.draft) : row.choice ?? row.reason ?? '';
    li.textContent = '#' + row.seq + ' ' + row.caseId + ' ' + row.type + reference + receipt + ' ' + detail;
    return li;
  }));
}

function apply(action) {
  try {
    result = run([...actions, action]);
    actions.push(action);
    if (action.type === 'preview') savedPreview = result.state.preview;
    if (action.type === 'confirm' || action.type === 'inject') {
      const last = result.history.at(-3);
      if (result.history.at(-1)?.type === '再評価' && last?.type === '送信') sentEvent = last.event;
    }
    render();
  } catch (error) {
    el('status').textContent = error.message;
  }
}

el('edit').addEventListener('submit', event => {
  event.preventDefault();
  apply({type: 'edit', value: el('budget').valueAsNumber});
});
for (const type of ['preview', 'confirm', 'cancel']) {
  el(type).onclick = () => {
    if (type !== 'cancel' && el('budget').valueAsNumber !== result.state.draft) {
      el('status').textContent = '先に予算の入力を下書きへ反映してください';
      el('budget').focus();
      return;
    }
    apply({type});
  };
}
el('case').onchange = () => apply({type: 'switch', caseId: el('case').value});
el('inject').onclick = () => {
  const {state} = result;
  const sample = state.preview ?? {
    schema: version, caseId: state.caseId, fixtureId: 'fictional-trip', recordId: state.caseId,
    rule: 'budget-v1', revision: state.revision, eventId: 'control', field: 'budget', value: state.draft, previewSeq: 0,
  };
  const independent = {...sample, eventId: 'control-' + result.history.length};
  const controls = {
    duplicate: sentEvent, altered: sentEvent && {...sentEvent, value: sentEvent.value === 50000 ? 49999 : 50000},
    stale: state.revision > 0 && {...independent, revision: state.revision - 1},
    future: {...independent, revision: state.revision + 1}, missing: {...independent},
    cross: {...(savedPreview ?? sample), caseId: state.caseId === 'trip' ? 'alternate' : 'trip'},
    field: {...independent, field: 'reference'}, preview: savedPreview && !state.preview && savedPreview,
  };
  delete controls.missing.value;
  const event = controls[el('fault').value];
  if (event) apply({type: 'inject', event});
  else el('status').textContent = '先に対応する確定またはプレビューを行ってください';
};

el('export').onclick = () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], {type: 'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'r3-phase2-experiment.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
el('import').onchange = async () => {
  const request = ++importRequest;
  try {
    const file = el('import').files[0];
    if (!file || file.size > 1000000) throw new Error('1 MB以下の実験JSONを選択してください');
    const text = await file.text();
    if (request !== importRequest) return;
    imported = replay(text);
    el('step').max = imported.frames.length;
    el('step').value = imported.frames.length;
    el('controls-replay').hidden = false;
    el('replay-status').textContent = '一致を確認。' + imported.frames.length + '操作を再生できます';
    el('step').oninput();
  } catch (error) {
    if (request !== importRequest) return;
    imported = null;
    el('controls-replay').hidden = true;
    el('replay').textContent = '';
    el('replay-status').textContent = '再生できません — ' + error.message;
  }
};
el('step').oninput = () => {
  const index = Number(el('step').value);
  const frame = imported.frames[index - 1] ?? run().state;
  el('replay').textContent = index + '操作目　' + frame.caseId + '　受理済み ' + yen(frame.accepted) +
    '　rev ' + frame.revision + '　受領 ' + frame.receipts + '　次回答 ' + (frame.next?.choice ?? (frame.next ? '判断保留' : '未評価'));
};
render();
