"use strict";
const $ = (id) => document.getElementById(id);
const P = window.PILOT;
const norm = (s) => s.normalize("NFKC").toLowerCase().trim().replace(/\s+/g, " ");
function add(node, tag, text, cssClass) {
  const child = document.createElement(tag);
  child.textContent = text;
  if (cssClass) child.className = cssClass;
  node.append(child);
  return child;
}
const S = P.summary;
for (const label of [`棚卸し ${S.exhibits} 展示`, `試行 ${S.pilotExhibits} 展示`, `未判定 ${S.undecidedExhibits} 展示`, `試行 ${S.pilotFamilies} ファミリー`]) add($("counts"), "li", label);
for (const [id, label] of Object.entries(P.families)) add($("family"),"option",label).value = id;
add($("family"),"option","未判定").value = "undecided";
for (const c of P.candidates) add($("candidates"),"li",`${c.name} — ${c.state}：${c.purpose} [${c.refs.join(", ")}]`);
for (const [k, s] of Object.entries(P.sources)) {
  const item = add($("sources"),"li",k + "：");
  add(item,"a",s.title).href = s.url;
  add(item,"span"," — " + s.scope);
}
function render() {
  const q = norm($("search").value);
  const filter = $("family").value;
  const results = $("results");
  results.replaceChildren();
  const selected = P.inventory.filter((r) => {
    const f = r.pilot?.family ?? "undecided";
    if (!$("all").checked && !r.pilot) return false;
    if (filter && f !== filter) return false;
    return !q || String(r.id) === q || norm(`${r.name} ${r.legacyCategory} ${P.families[f] || ""} ${r.pilot?.subtype || ""}`).includes(q)
      || Object.entries(P.aliases).some(([a, target]) => q === norm(a) &&
        (target === f || (r.pilot && target === f + "/" + r.pilot.subtype)));
  });
  $("result-count").textContent = `${selected.length} 件表示`;
  if (!selected.length) add(results,"p","該当する展示がありません。条件を解除して探せます。");
  for (const f of [...Object.keys(P.families),"undecided"]) {
    const rows = selected.filter((r) => (r.pilot?.family ?? "undecided") === f);
    if (!rows.length) continue;
    const group = add(results,"section","", "family");
    add(group,"h3",`${P.families[f] ?? "未判定"} ・ ${rows.length} 件`);
    for (const r of rows) {
      const row = add(group,"article","","row");
      row.dataset.exhibitId = r.id;
      const old = add(row,"div","");
      add(old,"span","整理前 • " + r.legacyCategory,"label");
      add(old,"strong",`#${r.id} ${r.name}`);
      add(old,"p",`基本定義：${r.classification.basic.join("、") || "該当なし"}`,"small");
      const proposal = add(row,"div","");
      add(proposal,"span","整理後 • 研究候補（未採用）","label");
      if (!r.pilot) { add(proposal,"p","UNDECIDED：元のIDと分類を保持"); continue; }
      add(proposal,"strong",r.pilot.subtype);
      add(proposal,"p",r.pilot.reason);
      if (Object.keys(r.pilot.facets).length) add(proposal,"p",Object.entries(r.pilot.facets).map(([k,v])=>k+"="+v).join(" / "),"small");
      add(proposal,"p",`対象区分：${r.scope} ｜ 教材の来歴：独自教材 ｜ 比較の根拠：${r.pilot.refs.join(" / ")}`,"small");
    }
  }
}
for (const id of ["search","family","all"]) $(id).addEventListener("input", () => {
  if (id === "family" && $(id).value === "undecided") $("all").checked = true;
  render();
});
document.querySelector("form").addEventListener("submit", (e) => e.preventDefault());
$("reset").addEventListener("click", () => {
  $("search").value = "";
  $("family").value = "";
  $("all").checked = false;
  render();
  $("search").focus();
});
render();
