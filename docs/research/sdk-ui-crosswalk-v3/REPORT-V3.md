# Intelligent UI Museum 第3次（A〜R）
**PARTIAL：研究限定。** 現行展示を置き換えず、固定V2から独立して作業。第2次開発レビュー・承認は [#138](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/issues/138#issuecomment-7731542668) から読み戻した。
| 工程 | 判定 | 成果・残件 |
|---|---|---|
| A | PASS | V2固定1c72449b67c1ee49bdac398646b882b544ef3955／tree26509be561add10ae1fb149a5f21435feb85e355。29/40/17/171、246関係。旧Chromium/WPE各57/57は旧原票。 |
| B | PARTIAL | 検索・全件逆引き・固定SDK実物・静的閲覧。CATALOG-ACCEPTANCE.mdの研究契約。正式CI・実機・正式受入は未成立。 |
| C | PASS | 7区分の根拠を明示。公式パッケージ0.2.2。v10直接 Alert/Badge/Button/Select/Switch/Tooltip、v11直接0。操作比較候補と公式利用を混ぜない。 |
| D | PARTIAL | 統合工房の隔離試作。R3 #113の因果とログ、R4 #115の固定状態、R5 #114/#122の複数操作と端末制約を再利用。 |
| E | PARTIAL・公式経路HOLD | 原対話のユーザーメッセージ＋実AIの解釈は限定確認。操作の真正性、Apps SDKホスト、追加の本人試験は未成立。 |
| F | PARTIAL・実AI経路HOLD | 目的コンテンツを隔離フレームのマーカーで照合。実公開先、AIへの受渡しは未実施。 |
| G | PASS（原対話の範囲） | 円グラフcを受信し合成A40/B35/C25の円グラフ構造化出力。SDKイベント直結と描画はUNKNOWN。後続の分析室は提示のみ。 |
| H | PARTIAL | ローカル・規則模擬を同一課題で比較。実AIはHOLDを表示し送信しない。実AI性能・費用・人の負担は測っていない。 |
| I | PARTIAL | 共通仕様0.1（仮）。操作要求・実行・結果・検証を分離。実アプリでは未承認。 |
| J | PARTIAL | 年・値の補正・3グラフを非AIで計算し、模擬AIで比較/条件パネルを追加。履歴とセッション内復元。実AI生成は未実施。 |
| K | PASS（合成） | 一括承認候補と個別否認/保留/条件/修正、確認票と編集時失効。外部へ実行しない。 |
| L | PASS（合成範囲） | 11対照、独立追加のスキーマ検証とブラウザー対照。初回の指摘を保持。 |
| M | 共有 | 既存6先（5リポジトリ、Loading MuseumとAI Control Windowは同じリポジトリに別Issue）。読戻しはGitHub記録。 |
| N | PARTIAL | Cloud Chromium/WPE・合成イベント・JSON。物理iPhone、VoiceOver、Windows/Linux実機NOT_TESTED。 |
| O | PARTIAL | 図鑑、対話・Select、TextLink、分析、一括承認、故障とデバッグを往来。実AIは未接続。 |
| P | HOLD（正式CI） | 独立技術審査は別票。Draft開設で自動起動するため保留。main不変。 |
| Q | HOLD（正式保全） | 本人向け搬送の再取得と正式EAMを分離。原対話の無断共有なし。 |
| R | PARTIAL | 操作HTML・静的HTML・Windows ZIP・仕様・試験・保全票・再開bundle。マージ・公開なし。 |
### 名前と仮説
Generative UIは生成画面の研究例、Conversational Applicationは対話型の応用で必ずしも画面再構成しない。Emergent UIは定義がまだ広い。Dynamic Application Generationは[既存の同名技術用例](https://patents.google.com/patent/US9836191B2/en)がありDAGも別の意味があるので正式名にしない。[Generative Interfaces研究](https://aclanthology.org/2026.findings-acl.74/)・[対話型の用例](https://www.plopcon.org/proceedings/plop/2024/papers/26-brown.pdf)。暫定で「対話を通じたアプリケーション形成」。
事実：操作、選択票、到達、AIの解釈は同じ観測ではない。仮説：AIに委ねる価値は文脈解釈や次の分析の提案。定型計算、ID照合、結果の状態管理は非AIで再現し、人の確認を保つほうがよい。
次は本人の明示確定後のみ検査番号を渡す比較と、リンク到達マーカーの実ホスト試験。認証・外部送信・料金が必要なら別承認。
