# Selectの輪郭とフォーカス復帰の診断記録

2026年12月28日 JST。Intelligent UI Museum v10を対象とした第14回・第15回の文書限定統合候補。調査の経緯は [Issue #28](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/issues/28)、[Issue #45](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/issues/45)、[Issue #144](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/issues/144) にある。

## 方法と比較単位

第14回は GitHub-hosted Windows 2025／Ubuntu 24.04と、Playwright 1.56.1のChromium 141／WebKit 26の4環境で、Apps SDK UI 0.2.2を使ったMuseum v10を診断した。表示条件は375×1000、light、root 100%、DPR 1、通常モーション。各枠で新規context/pageを作成し、登録順に実行した。履歴条件はA（前段Switch操作なし）、B（ON）、D（ON→OFF）。操作は初期状態取得、前段操作、見出しへの移動と安定待ち、Selectへの直接focus、Space、ポップアップ確認、Escape、登録済み介入、共通最終読取りと輪郭撮影の順とした。 [第14回事前登録](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/blob/8a8146001b2ac22c09eb624831b4a53e8ca48639/tests/select-round14/plan.json)

| 群 | 追加計測と対照 |
|---|---|
| A0 | Escape後の追加APIと意図的待機なし。初期・前段・共通最終読取りと最終撮影は残る |
| W0 | 追加APIなし。Escape操作終了から200msを目標にhost側だけで待つA1–A4の対照 |
| A1 / A2 / A3 | no-op evaluate / DOM・computed style読取り / 中間画面撮影を1回。その後にhost残余待機 |
| A4 | context生成時からtrace ON。Escape後の追加APIなし。host残余待機 |
| caller OFF / ON | 別の観測対照。trace OFF、意図的な追加待機なし。ONはJS `focus()`、イベント、DOM変更と実行境界を採取 |

hostの単調時計とページ時計は別々に扱った。MutationObserver通知はDOM変化の代理観測であり、React内部のcommit時刻は未計測。試行完了、計測の監査、プライバシー判定、因果判断、製品受入はそれぞれの根拠で評価する。

## 第14回の結果と時刻採取の修正

正本は [run 42977125778 / attempt 1](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/actions/runs/42977125778)、HEAD `8a8146001b2ac22c09eb624831b4a53e8ca48639`、tree `d7d5fb4e1b50327752668993c5eeede7c79426f7`。pilot 32枠、正式288枠を別々に集計した。同HEADの [PR再実行](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/actions/runs/42977649283) は正本の分母に含まない。 [第14回最終報告](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/pull/46#issuecomment-6790030294)

| 環境 | 正式枠 | A / B / Dで輪郭あり（各24枠） | A1–A4対W0の200ms予算成立 |
|---|---:|---|---:|
| Ubuntu Chromium | 72/72 | 24 / 24 / 24 | 34/36 |
| Ubuntu WebKit | 72/72 | 24 / 0 / 0 | 30/36 |
| Windows Chromium | 72/72 | 24 / 24 / 24 | 1/36 |
| Windows WebKit | 72/72 | 24 / 0 / 0 | 9/36 |

両OSのWebKitのB/Dで、追加API、trace、意図的な追加200ms待機、caller観測フックを外した条件でも輪郭欠落を観測した。これらを、試験した系列での輪郭欠落に必須とする仮説は棄却された。共通最終読取り・撮影の影響や、各介入の影響がゼロかどうかはUNKNOWN。最終snapshotでは全288枠でSelect triggerにfocusがあり、WebKitのB/Dでは `:focus-visible` がfalseだった。操作途中のfocus維持はこの所見で確定しない。

旧schema1は残余待機の前にoverrunを決め、独立審査で実測200.079417msと200.264178msの行を誤分類した。最終観測時刻を+1000msずらしてペアを再集計した反例も旧監査を通った。schema2は `finalStart − Escape API終了` をhostの元時刻から算出・保存し、監査とペア判定も元時刻から再計算する。閾値と試行数を維持したまま、修正後に反例を拒否した。最終版で旧基準を満たしたのは74/144組。残る70組は時間比較不能として残した。 [時刻分類P2修正](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/blob/8a8146001b2ac22c09eb624831b4a53e8ca48639/docs/select-round14/timing-repair.md)

最終HEADへの従前独立審査は、主runの診断原ZIP4点、pilotと正式の320行、別計算した240組、PNG・trace・caller、正式各環境の正常・異常対照計88件を固定版で確認した。記録はCOMMENTで、限定マージNOを維持した。 [固定版の独立COMMENT](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/pull/46#pullrequestreview-5855358257)

## 第15回の正式比較とWindows Chromiumの14組

[pilot 52221914205](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/actions/runs/52221914205) は HEAD `90f0f59052fda522817e27815d4ab4e5f24e324c`、4環境で96枠。調整用の48組では両側200ms以内が36組、最大ペア差はWindows Chromiumのtrace群11.428msだった。正式比較は [run 52222904321 / attempt 1](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/actions/runs/52222904321)、HEAD `ca5b02ad1c153e0af1634f305c35d12c5f0c0b82`、4環境で288/288枠。比較可能とする条件は両側195–205ms、ペアの差の絶対値5ms以下、比較前状態の一致とし、丸め前の実測値を使った。 [第15回事前登録](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/blob/ca5b02ad1c153e0af1634f305c35d12c5f0c0b82/docs/select-round15/TIMING-FORMAL.md) · [正式結果](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/issues/144#issuecomment-8139062879)

| 環境 | 比較可能 | 従来の200ms予算成立 |
|---|---:|---:|
| Ubuntu Chromium | 36/36 | 34/36 |
| Ubuntu WebKit | 36/36 | 32/36 |
| Windows Chromium | 22/36 | 7/36 |
| Windows WebKit | 36/36 | 15/36 |
| 合計 | 130/144 | 88/144 |

全144組の比較前状態は一致。比較可能な130組の輪郭・`:focus-visible`不一致は各0件。Windows Chromiumで比較できなかった14組は時間条件不成立として分母に残し、輪郭の効果判定を保留した。旧基準74/144（第14回）と88/144（第15回）は別runの結果であり、pilotや追加試験を正式分母に加えない。

| 条件・反復 | 群 | W0 → 介入の枠 | W0 ms | 介入 ms | 介入−W0 ms | 範囲外 | 差5ms以下 |
|---|---|---:|---:|---:|---:|---|---|
| A・1 | A4 | 2→6 | 199.306 | 207.251 | +7.944 | 介入 | 不適合 |
| A・2 | A1 | 29→28 | 210.957 | 213.092 | +2.135 | 両側 | 適合 |
| A・2 | A2 | 29→27 | 210.957 | 210.837 | −0.120 | 両側 | 適合 |
| A・2 | A3 | 29→26 | 210.957 | 203.100 | −7.857 | W0 | 不適合 |
| A・2 | A4 | 29→25 | 210.957 | 204.877 | −6.081 | W0 | 不適合 |
| A・3 | A2 | 50→52 | 198.953 | 212.141 | +13.187 | 介入 | 不適合 |
| B・1 | A4 | 9→13 | 199.476 | 207.968 | +8.492 | 介入 | 不適合 |
| B・2 | A3 | 36→33 | 199.731 | 207.008 | +7.278 | 介入 | 不適合 |
| B・3 | A1 | 57→58 | 199.453 | 209.556 | +10.102 | 介入 | 不適合 |
| B・3 | A2 | 57→59 | 199.453 | 207.393 | +7.940 | 介入 | 不適合 |
| B・3 | A3 | 57→60 | 199.453 | 208.121 | +8.668 | 介入 | 不適合 |
| D・1 | A2 | 22→18 | 201.131 | 207.519 | +6.388 | 介入 | 不適合 |
| D・1 | A4 | 22→20 | 201.131 | 210.090 | +8.959 | 介入 | 不適合 |
| D・2 | A2 | 43→41 | 201.620 | 209.575 | +7.954 | 介入 | 不適合 |

実測範囲だけ外れたのは2組、実測範囲とペア差の両方が外れたのは12組。範囲外の計測値はすべて上限超過。A・反復2の4組は共通W0（29枠、210.957ms）を参照するため、14組を14件の独立障害として数えない。Windows ChromiumでEscape後の介入API終了または介入開始マーカーまでは最大78.283ms、介入終了から最終読取り開始までは最大0.028ms。元の正式試行にはタイマー登録とcallbackの時刻がなく、この間の遅れの個別原因はUNKNOWN。A4はtraceと群の違いが重なっており、第15回の除外率だけでtraceの因果影響を分離できない。 [14組の原票分析](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/issues/144#issuecomment-8139979336)

## Windows Chromiumでの時間制御とフォーカス復帰候補

### 合成ページの待ち方式対照

[run 52229540519 / attempt 1](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/actions/runs/52229540519)、HEAD `9805bf728178aa0a17ab23b92f24b4e99c5680d9`、Windows Chromiumで32/32枠。trace OFFの+5ms超過は単発1/8、早期起床0/8。trace ONは単発2/8、早期起床1/8。絶対誤差改善はtrace OFFが8/8、ONが7/8で、事前に定めた対照側の超過件数も含めた改善判定に達したのはONのみ。単発の超過3枠ではcallbackが206.378–215.919msに遅れた。早期起床の最大2,090回のyieldは処理負荷を評価する根拠として残した。合成ページでの所見を実Selectや第15回の個別試行の原因へ直接転用しない。 [合成試験の計画](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/blob/9805bf728178aa0a17ab23b92f24b4e99c5680d9/docs/select-round15/TIMING-FOLLOWUP.md) · [合成試験の結果](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/issues/144#issuecomment-8139979336)

### Museum v10の実Selectでの待ち方式対照

[run 52231896702 / attempt 1](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/actions/runs/52231896702)、HEAD `65d37b9f4aebe162315a2407685e37f1d116265f`、Windows 2025 hosted、Node v22.24.0、Chromium 141.0.7390.37。条件BのMuseum v10 Selectに対して同じEscapeとA2読取りを行い、traceの同一層内で単発タイマーと早期起床だけを変更した。trace OFF/ON各6組、24/24枠を完了。計時はEscape終了を基準に、タイマー登録・設定目標・callback・最終読取り開始を記録した。 [追加試験の事前登録](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/blob/65d37b9f4aebe162315a2407685e37f1d116265f/docs/select-round15/REAL-SELECT-TIMER-PLAN.md) · [測定ログ](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/actions/runs/52231896702/job/161521420938)

| trace | 比較可能 | 絶対誤差が減った組 | 最終読取りまでの実測 単発 / 早期（ms） | 早期の最大yield | loop稼働時間差の中央値 |
|---|---:|---:|---|---:|---:|
| OFF | 4/6 | 5/6 | 199.803–213.869 / 200.032–211.103 | 1,185 | +2.817ms |
| ON | 0/6 | 4/6 | 268.382–300.764 / 260.073–278.298 | 0 | +0.004ms |

trace OFFの反復6では、単発タイマーの登録8.661ms、目標200ms、callback 202.118ms、最終読取り202.186ms。早期起床のタイマーは登録9.329ms・目標185ms・callback 186.127msと、登録186.166ms・目標196ms・callback 195.246ms。早期の最終読取りは200.675msで、組の差（早期−単発）は−1.511ms。trace ONでは両方式とも待ち前に200msを超え、12枠のタイマー登録は0件。数値上の誤差減少4/6を早期タイマーの効果と判定することはできない。

同一層の全12組で比較前・最終のDOM、幾何、スクロール、フォーカス状態と、輪郭・`:focus-visible` の比較結果は一致した。全24枠で最終triggerにfocusがあり、`:focus-visible` はtrue、輪郭はVISIBLE、輪郭計測は1,466変化pixelだった。CPU時間差の中央値は両層で0msと表示されたが、観測の粒度上、負荷ゼロの証拠とは扱わない。OFFのイベントループ稼働時間差は+0.046〜+5.425ms、早期方式は最大1,185回のyield。固定基準の比較可能5/6以上を両層が満たさず、この範囲では早期起床方式を採用しない。従来方式も、待ちに入る前の超過を補償できない。次の候補は前段読取りとtraceを制御した操作系列で、待ち開始前を直接区分できる設計。今回の24枠は第15回正式試験の母数に含めない。

### フォーカス復帰候補の個別比較

第14回のcaller probe ONで観測したEscape後のtriggerへのJS `focus()` は36/36試行でMuseum fallbackに対応した。source mapの帰属はOFF条件、SDKの条件付き復帰経路、ブラウザーの内部処理を覆わない。SDKの静的候補はCustomSelectが閉じるときの条件付き処理であり、実依存経路のRadix Popoverと同梱Radix Select、メニューを開く時点のfocusとは区別する。 [固定版の静的候補](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/blob/8a8146001b2ac22c09eb624831b4a53e8ca48639/docs/select-round14/static-candidates.md)

第15回のWindows Chromium正式原票を読み戻したところ、caller probe ONの9/9枠でEscape後のMuseum行40が記録されていた。SDK行472は9/9枠でメニューを開く際に観測された。Escape後のSDK復帰候補の記録は0/9枠であり、当該候補の到達条件は未確認。 [Windows Chromiumの第15回正式原票](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/actions/runs/52222904321/artifacts/18021525974)

復帰候補の比較は待ち方式の比較から分離した。Windows Chromiumの条件B、probe ON、trace OFF、Escape後の意図的待ちなし。2つの隔離ビルドに同じ分岐カウンターを入れ、Museumの該当する `trigger.focus({preventScroll:true})` の実行有無だけを比較する。開始前のDOM・幾何・スクロール一致、両版の分岐到達、active版の対象JS呼出しあり・suppressed版の対象JS呼出しなしを組の評価条件にした。SDK側の個別無効化は、復帰候補の陽性対照が得られるまで保留した。 [復帰候補の事前登録](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/blob/236219e445452cc67f4c583f036a25f07cbb5abf/docs/select-round15/MUSEUM-CALLER-PLAN.md)

初回 [run 52232515220](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/actions/runs/52232515220) は準備でFAIL、試行なし。作業コピーに既存distが取り込まれていたため、ビルド出力先を独立したVite outDirに分離して、先行コピーを保持したまま再試行した。 [再試行の固定HEAD](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/commit/227f7aba55f87edc9f1bb3d74be86e072e006cb9)

[再試行 run 52232745436 / attempt 1](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/actions/runs/52232745436)、HEAD `227f7aba55f87edc9f1bb3d74be86e072e006cb9` で6/6枠・3/3組が評価条件を満たした。開始状態は3/3組で一致し、対象分岐に各版で1回ずつ到達した。

| 版 | Escape後の対象JS呼出し | 最終のactive要素 | triggerの `:focus-visible` と輪郭 |
|---|---|---|---|
| active | Museumあり、SDK候補の観測なし | triggerのSPANに復帰（3/3） | true・VISIBLE（3/3） |
| suppressed | MuseumとSDK候補の観測なし | BODY（3/3） | false・FOCUS_LOST（3/3） |

両版でSelectは閉じ、documentのfocusは保持された。条件B・probe ON・trace OFFでのMuseum対象呼出しの寄与を確認した。SDK候補の寄与、probe OFF、他条件、実機入力、ブラウザー内部および製品上の根本原因はUNKNOWN。 [再試行の測定ログ](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/actions/runs/52232745436/job/161524068799)

## 旧FAIL、証拠、受入範囲

- 第14回の初回 [run 42974208038](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/actions/runs/42974208038) は原票取得時のredirectに関する問題を検出して中断した。対象の取得job 130372228188はrunner未割当・steps空で未実行。診断ジョブはChromium 2件成功、WebKit 2件中断だった。[run 42975032724](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/actions/runs/42975032724) はredirect修正後に成功したが、schema1の時間分類P2はこの版で発見された。元の中断・FAILと、後のschema2の成立を独立して保持する。
- 第14回の診断rawは artifact 13836232292、13835523916、13836212545、13836795441。正本runのraw、status、audit計12点は内蔵ディスク単体故障に備えて別物理のSSDに保存し、独立復元まで確認した。取得・照合は別担当・別プロセス・別の本人限定作業領域で、Windowsホストと所有者資格は共通。切離し後、再起動後、他ホスト・他資格での復元と同一建物の障害は未検証。原証拠は既存保全先と照合記録を参照し、私的パスや媒体の固有値を本資料に含めない。 [Issue #47の正式記録](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/issues/47#issuecomment-8132141602)
- 第15回の正式原ZIPは以下の4点。Actions上の失効予定は2027年3月28日13:16:24 JST。Windows Chromiumの既存原ZIPの所在とサイズを再確認し、従前の直接取得・SHA-256・CRC 381項目・内部manifest 379項目・72行の照合を再利用した。残る3点は第15回実施担当とは別担当が同じWindows・所有者資格でActionsから直接取得した。各点でサイズとSHA-256、CRC 381/381、内部manifest 379/379、入れ子trace CRC 9/9、固定run・版と72行の一致を確認。全4点44,047,050 Bを既存受領票による暫定受付とした。今回の受領票SHA-256は `2c4462bd387291919b7ab593df28a85f1e97eec278931b24c35f41e74621a3fd`。長期保全と別保全先からの独立復元はHOLD。第14回の既存承認は、正式保全した12点に適用する。 [第15回原票の従前照合記録](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/issues/144#issuecomment-8139979336)

| 第15回正式原ZIP | サイズ（B） | SHA-256 |
|---|---:|---|
| [Ubuntu WebKit 18022310089](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/actions/runs/52222904321/artifacts/18022310089) | 12,615,243 | `c3a3c639265f311f52962a326e899f06922d711a4d46846cbc8d6b4ef636ed52` |
| [Windows WebKit 18022225357](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/actions/runs/52222904321/artifacts/18022225357) | 9,089,754 | `f7521682e35cfe3e9c289d0f26cb11cfdb27723a492dcabffa2585d225d11ffd` |
| [Windows Chromium 18021525974](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/actions/runs/52222904321/artifacts/18021525974) | 10,595,333 | `35acabb608713f77382394d478224a3e91890618a9ed8ae463ab77abab976a02` |
| [Ubuntu Chromium 18019934089](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/actions/runs/52222904321/artifacts/18019934089) | 11,746,720 | `3b4a54890d6f06b2f649e0fbee6bb117728e8484fb5b6e16b1c971d34871186b` |

[PR #23](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/pull/23) のS3-1製品受入NOは別の判定。旧独立レビューでは Windows WebKitでのSelect操作が統合版fresh 2/20、元main 1/20で失敗し、当時の通常CIのclip job中断も保持された。第14回・第15回から、この結果や実機Safari、VoiceOver、物理キーボード、他の表示条件への判定を更新しない。 [PR #23固定版の独立レビュー](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/pull/23#pullrequestreview-5806841582)

この候補の対象は研究方法、観測できた結果、限界、証拠索引を記載するMarkdown 1点。基点は `main` の `ba962407121d68c26efcc00efda21d125a171979`。製品実装、診断workflow、試験や受入条件、原票および配信設定の変更は含まない。旧PRの独立審査は固定版に限って再利用し、新しい本文の出典・数値・適用範囲と差分を別担当が確認する。研究資料の限定統合に必要な判断は、文書の独立審査と所有者の正式マージ判断。製品受入の判断は別工程で扱う。PR #46はDraft・限定マージNO、SitesとStage 3はHOLD、PR #23は製品受入NO、根本原因はUNKNOWN、第15回の長期保全は保留。
