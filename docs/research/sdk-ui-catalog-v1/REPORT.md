# Intelligent UI Museum 公式SDK比較図鑑 第1次（A〜T）
2026年12月14日 JST。A〜Vは最終報告。工程A〜Tは下表参照。

## A. 総合判定：PARTIAL
公式の公開範囲とMuseumの全171展示を別軸で台帳化。npm公式部品の操作版、既存v11との比較画面、操作不要の携帯用静的一覧を制作。正式CI、正式受入、Windows／iPhone実機は別判定。

## B. 調査対象の固定
| 対象 | 固定・出典 |
|---|---|
| 公式main | `0f00143c7a639906f1621fe58e1b6be7b5bea46d` / tree `5c2aabc9e419aa1c55d6ebb8d219e19287bbb494` |
| [GitHub release v0.2.2](https://github.com/openai/apps-sdk-ui/releases/tag/v0.2.2) | `5a30ccba75283dd826ee99dfc506d87fde420a9f` / tree `901f7fbc7eef6f034a9ce8cf8844b808cbc26b42`。mainとの差は公開workflowのみ |
| [npm 0.2.2](https://registry.npmjs.org/@openai%2fapps-sdk-ui/0.2.2) | 2026-05-05 19:26:09 UTC。gitHeadはmain側。1,092,414 B SHA256 `4bd4f51bc299e373278d62e4add789d84de483ca51a87fa6cec1398bc870a288`、MIT。過去npm 0.1.0/0.2.0/0.2.1 |
| [Storybook](https://openai.github.io/apps-sdk-ui/) | docs 40、story 197、41見出し。固定mainの[公式デプロイ実行](https://github.com/openai/apps-sdk-ui/actions/runs/25396569502)を確認。ただしHTTP取得したindexのバイト列と当該配布Artifactの照合は未実施 |
| Museum main | `ba962407121d68c26efcc00efda21d125a171979` / tree `6e2421450e8c0ee85caebf9802d5bb10c9a1f635` |
| Museum先行固定 | `9fce11892393ead531f9ad79786b2dd525144c8c` / tree `0be6f594af0ef8df68de18b2c1b0f938a6e33245`。v10/v11重点ソースと資産を照合。先行R6 JSONの候補と名称を既存展示の実装判定には使わない |

## C. D. 部品数と内訳
29公開モジュール。名前付きのReact値は40（Provider 1、ドット構成を持つ親7、その他の基本・派生・表示等32）とSVG 745、計785。これは「工程で定義した粒度」で、基本部品が32種類という主張ではない。派生・組立例としてButtonLink・CopyButton、AvatarGroup、CopyTooltip、ShimmerableText、CodeBlockBase、Transitionの5公開名を分離。派生関係と同じ物理ディレクトリは別軸。公開ドットメンバー27は別集計。ModalはAGENTSの例にあるが現行配布にない。Museum #42のModalは独自教材。v0.2.1のアイコンObjectはv0.2.2でObjectIconへ改名。旧名を加算しない。

## E. 公開Hooks・ユーティリティ
842モジュール修飾付き実行時API名＝部品785＋Hooks18＋補助39。裸の名前841（Menu重複）。hooks入口14、hooks入口からの実行時値20（うちHooks15）。残りのHooksはMarkdown、Popover、theme各1。型専用44とCSS 1経路を別集計。47の実行時経路、CSS込み48。公開エクスポート7パターン。内部ファイルが配布されてもexports外は公開APIでない。具体的な名前はAPI.json。

## F. G. H. I. 既存展示との照合
R1とv11のID・名称・分類171/171。v11直接0、独自171（出自「独自実装」156、「公式仕様参考」15）。SDK冠の12件も独自。隔離v10のみ直接6：Button、Badge、Select、Switch、Tooltip、Alert。テスト側のSelect追加や、v10内部のSelectControl・Icon・テーマ基盤等は独立展示でない。v11比較対象25系統（独自教材11、部分対応14）、専用未確認4、69関係／62展示。既存v11の全171件の動作再試験・正式受入・支援技術評価を意味しない。
v10の6はこの研究の既存基準。今回の新規隔離見本29系統を混ぜて既存直接数を29に変更しない。後続R1/R2、R4/R5とR6は研究資産として参照。全後続試作の動作受入は未実施。

## J. K. 対応表と優先度
Family-Crosswalk.csv／Catalogue.json／Museum-171.json。操作の照合では、TextLinkとProvider（ルーター橋渡し・戻る動作）、SelectControl（選択肢を持たない起点、既存Select内部からの使用あり）を先行。Avatarの画像と代替、Imageの読込み失敗とalt、Iconの文脈ラベルは各1つから。Badgeは既存v10の再利用で足りる。Gaps.jsonに記録。

## L. M. 操作版と3系統
START-CHECK.cmd → 比較図鑑 → 行の「比較する」→ 左右の「ここで表示」。実SDKと既存v11を別実行域に表示。公式／独自切替可能。検索・分類・直接／独自／部分／未確認絞り込み、関係、JSON保存。携帯用は静的HTMLのみで読める。R1分類17/14/19/7/12は維持。新旧関係はTaxonomy-crosswalk.json、A/B/Cと既存メモカード候補はOrigins-ABC.json。AはChatGPTに限定しない。採用と観測を分離。

## N. Intelligent UI本質研究
[公開UIガイド](https://developers.openai.com/plugins/concepts/ui-guidelines)のアプリ向け部品と[ホスト接続](https://developers.openai.com/plugins/build/chatgpt-ui)は別。Selectは固定条件の普通のGUIでも使用可能で、部品を使うだけでは利用者の意図を理解した証拠にならない。操作結果を次の判断へ戻すには、実行要求の意味、状態の保持、結果の照合という別の契約が要る。本件は実AI・MCP未接続で、ChatGPT内部実装の同一性はUNKNOWN。

## O. P. Q. 共有・試験・審査
既存#138/#81を記録先とする。既存関連Issueには成果に直接関係する項目だけを追記する。共有結果の正本リンクは提出記録を参照。
Node 24.24.0、npm 11.21.3、Python 3.12.16、Git 2.56.1。SDK React 19.0.0、Tailwind 4.0.17、Vite 6.4.5。Chromium 158.0.8127.0、390/1280。公式操作40/40（前段34/34）、比較＋静的32/32。既存v11静的18項目、Node契約17/17。同一基盤の別担当が公開名・来歴・失敗対照を審査。INDEPENDENT-REVIEW.md。全40部品の全状態・745アイコン個別描画・支援技術は未試験。本物のiPhone試験を代用しない。
正式CI HOLD：現行の必須起動条件（課金/保持/一括原ログ経路）の再成立なし。既存mainの `ci.yml` はmainへのpushと絞込みのないpull_requestで起動。新Draftを無害と見なさない。

## R. S. 保全・GitHub
正本：#138・#81と研究ブランチ。main、現用展示、公開ページに変更なし。中央規約は発効v0.5.0の用途別認定に従う。ローカル原票・公開原資料の元SHA・配布物ハッシュと復元資料を保持。Libraryは受渡し、正式長期保全・Drive認定用途への転用・EAM登録・新CI原ログなし。証拠の再構成と原資料を別分類。

## T. U. V. 所有者確認・残件・次工程
今すぐ実機操作は不要。次は切替・キー・戻る動作から：公式SelectとSelectControl、同じ遷移先でTextLinkの比較、iPhone Safariの非破壊試験。その後、通常／異常／結果未確認を区別する待機UIを、AIが選択した場合と固定GUIの場合に同じ条件で比較する。部品追加数よりユーザー操作→結果→応答の追跡性を優先。

| 工程 | 判定 | 実施内容・制約 |
|---|---|---|
| A–C | PASS | GitHub、タグ、npm配布、宣言、Storybookの公開範囲を別固定 |
| D–E | PARTIAL | 全公開値・型・構成メンバー台帳と関係。系統単位の概要、全シンボルの個別作用・全props実測は未完 |
| F–H | PARTIAL | v11/R1全件、v10の直接照合、関連研究固定。後続試作全動作、全件支援技術は未試験 |
| I–J | PASS | 改訂候補、先行6含む不足、既存分類保持 |
| K–L | PARTIAL | 合成データで29系統の実パッケージ見本。全状態と物理は未試験 |
| M–N | PARTIAL | 固定v11の関連展示と公式を操作比較。無対応時は表示しない。API完全同等性は未確認 |
| O–P | PASS | 台帳分離、根拠・反例、ChatGPT内部と区別 |
| Q | PARTIAL | 新規知見のある既存Issueのみ共有対象 |
| R–S | PARTIAL | 独立検査、Chromium、ローカル原票・固定資料・GitHub記録。正式CI/認定保全HOLD |
| T | PARTIAL | 静的・比較・Windowsキット・再開資料あり。実機未試験 |
