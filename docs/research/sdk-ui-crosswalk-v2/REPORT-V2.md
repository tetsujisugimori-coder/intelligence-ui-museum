# Intelligent UI Museum｜公式SDK比較図鑑 第2次 U〜AL
**総合 PARTIAL。** まず iPhone は `IUM-Component-Crosswalk-Static.html`。ZIP不要、検索なし。操作版 `IUM-Component-Crosswalk-V2.html` は「SDK 40部品」→「SelectControl」→固定出典・Museum逆引き。WindowsではZIPを展開して `START-CHECK.cmd`。実物見本が埋込で動かない場合は同梱 `official-v1.html` を直接開く。プレビューはSafari実機試験ではない。
 
|工程|判定|結果|
|---|---|---|
|U|PARTIAL|第1次HEAD/treeと固定ソースを独立照合。新規のnpm tarball取得は環境制約で未確認。固定のV1実物SHAを確認。|
|V|PASS|7つの研究分類・29系統。OpenAI公式の分類としない。|
|W|PARTIAL|公開名40件・インポート・ソース・関連型・構成を固定。全設定・全イベント・全アクセシビリティ契約の新規実測はなし。|
|X|PASS|固定17定義を改訂せず採録。171展示と別計数。LinkはR1タグ0。|
|Y|PASS（台帳の網羅）|246レコード＝系統比較29・部品研究候補／非対応40・v10直接6・R1展示分類171。対応候補を確定同等としない。|
|Z|PASS（研究実装）|単一データから静的・縦型／横並び・逆引き・検索・絞り込み・JSON/CSV。正式採用はHOLD。|
|AA|PARTIAL|固定前版の真正SDK見本を同梱再利用。選択・入力・遷移を実物で操作可能。各propsの全種類や全件左右ライブ比較は未完。|
|AB|PARTIAL|27メンバー・部品と系統・定義と表示の逆引き。構成辺すべての対話表示は未完成。|
|AC|PARTIAL|公式実物・独自展示の出典・実観測未知・合成拡張を区別。四方式を同一の実操作で並べる試験は未完成。|
|AD|PASS（再評価）|部分対応14、v11専用未確認はProvider・Badge・Image・TextLink。Badgeはv10直接ありで重複制作しない。Providerを展示数のためだけに追加しない。TextLinkの操作結果が次へ渡ることを優先。|
|AE|PARTIAL|745名の別一覧と名称検索。見た目・新規色/線幅・SVG取得は未実装。実物は前版プレビューの範囲。|
|AF|PARTIAL|18名、公開モジュール/インポートと6種の研究分類。Hookを視覚部品と数えない。全Hookの操作見本は未制作。|
|AG|PASS（限定実験）|SelectControlとTextLinkについて、意図→提案→模擬実行→結果照合→次応答を分け、不一致を停止。実AI・MCP・API・複数ターン本番動作ではない。|
|AH|PARTIAL|320/390/1280、文字200%、no-JS、キーボードのクラウド試験。物理iPhone・Windows・VoiceOverはNOT_TESTED。|
|AI|HOLD（正式）|固定台帳の正常/故障対照とブラウザーは別原票。DraftがArtifact付きCIを自動起動する。現時点の統合起動条件全件が未確認。|
|AJ|PASS（限定審査）|独立固定ソース・集計照合、ブラウザーの再実行。320px/200%の横はみ出しの反例を修正。完全なアクセシビリティ・既存171全実操作は対象外。|
|AK|PARTIAL|研究の固定版・JSON・試験・受領票。受渡しと正式長期保全は別。Draft・正式CI・新CI原ログはHOLD。|
|AL|PASS（確認資料）|静的／操作HTML、Windows確認ZIP、4 CSV、JSON、Markdown全件一覧、調査記録、再開票。研究用ブラウザー版。|

## 集計と採否
公式SDK 0.2.2：29研究系統、40非アイコン公開部品、745アイコン、18 Hooks、39その他、842実行時API。27ドット記法・型44・CSS入口1は別。v11比較候補は25系統、同版の直接実装0。v10実SDKはButton、Badge、Select、Switch、Tooltip、Alertの6部品。171件は固定R1展示で、今回171試験を行った意味ではない。全29＋40＋17の名称と関係は **Unified-Crosswalk.md／JSON／CSV／両HTML** に掲載。ライセンスはOpenAI MIT・V1依存の通知を同梱。
 
SelectControlはトリガーであり、候補一覧の供給や確定は別。TextLinkが目的地に移るだけでは、次の応答への結果反映を確認したことにならない。構成要素の外観・import名ではなく、何が操作され、どの結果を確認して次へ渡したかを研究上の判断軸にする。別系統の実観測UIは候補を事実に格上げしない。
 
## 次工程
1. SelectControl・TextLinkの合成対照を各1件、同じ目的と安定したIDで実物SDK＋Museum実装＋結果照合に結ぶ。候補一覧の有無、誤った遷移先、古い結果の再利用を分ける。
2. CI起動前に予算・上限停止・Artifacts容量・原証拠経路・独立担当を確認。回収計画を固定したうえでDraft/正式CI。main直接変更・公開・マージ・分類改訂なし。
3. 利用可能なときに物理iPhone Safariで静的一覧から往復、文字拡大と読み上げ。Windowsは既存ZIP起動票。新規のアイコン・展示数を目的にしない。
