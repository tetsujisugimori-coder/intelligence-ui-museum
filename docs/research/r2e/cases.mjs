const base = {
  fixtureId: 'trip-budget', schemaVersion: 1, recordId: 'trip-01', revision: 1,
  fields: {budget: 65_000, alerts: true, note: '交通費を含める', reference: '架空の週末旅行'},
};
const {budget: omitted, ...withoutBudget} = base.fields;

export const fixtures = [
  {label: '旅行予算', input: base},
  {label: '0・false・空文字列', input: {...base, fixtureId: 'valid-empty',
    fields: {...base.fields, budget: 0, alerts: false, note: ''}}},
  {label: '予算が欠落', input: {...base, fixtureId: 'missing-budget', fields: withoutBudget}},
  {label: '文字列の「0」', input: {...base, fixtureId: 'wrong-type', fields: {...base.fields, budget: '0'}}},
  {label: '旧スキーマ', input: {...base, fixtureId: 'old-schema', schemaVersion: 0}},
];
