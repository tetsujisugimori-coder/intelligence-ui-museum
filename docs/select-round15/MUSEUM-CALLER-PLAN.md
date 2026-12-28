# 実Selectの復帰候補を個別に切り分ける小試験

2026-12-28 JST。Issue #144。Windows Chromium正式原票のprobe ON 9枠で、SDK Select.js 472行はEscape前のopen側で9/9、Museum select-focus-return.ts 40行のtrigger.focusはEscape後に9/9。SDK Select.js 269行の復帰候補のEscape後呼出しは観測0/9。SDK復帰候補を停止する対照は、陽性対照の経路を実測できるまで保留する。

- Windows 2025標準runner・Chromium 141.0.7390.37、Node 22、Playwright 1.56.1、SDK 0.2.2。実SelectのB条件、probe ON、trace OFF、Escape後の意図的待ちなし。activeとsuppressedで新規context/pageを交互に3ペア・計6枠。待ち方式の比較とは異なるrunおよび母数。
- 2つの隔離buildには同一の候補分岐訪問カウンターを入れる。2版で違うのは分岐内のMuseumの `trigger.focus({preventScroll:true})` を実行するかだけ。SDK、製品の管理元、依存lockは固定。作業コピーで両版をビルドし、同じローカル経路から試す。
- 当該分岐が両版で訪問され、activeでEscape後Museum呼出し陽性・suppressedで同呼出し無し、開始前のDOM・幾何・スクロール一致の組を評価する。最終active要素の種別、focus-visible、輪郭と閉鎖状態を記録。条件不成立は比較不能として保持する。
- 挙動差があれば、この操作とprobe条件における当該Museum呼出しの寄与に限定する。SDK候補、probe OFF、実機入力、他エンジン、ブラウザ内部の原因は未確認。1ジョブ・20分上限。集計と固定項目のみログに保存し、原画像/DOM/traceをアップロードしない。
