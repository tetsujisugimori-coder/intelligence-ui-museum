# R2-D 自由入力の限定受入契約

2026-12-06 JST、Work Cloud。基準 main `ece20e681a1b8f467379799efe517d70e8b38c14`。[#96](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/issues/96)・[#103の設計](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/blob/3b44ea17f24ffe19c4a0c1958332b01744e56d8a/docs/research/r2d/FREE-INPUT-DESIGN.md)。固定教材 `r2d-v1` の11ケース・契約12件を比較の基準に使う。評価はページ内で完結する架空教材。外部へのデータ送信、永続保存、実AI、自由記述からの自動判定は対象外。Stage 3 HOLD。

## 入力と表示

- 参考文は空白以外を1文字以上含む Unicode 1〜1,000コードポイント。プレビューで文字として表示し、判定規則への入力には使わない。
- 目的は `explain`、`act`、`mixed`。操作は `filter`、`compare`、`confirm` の集合。既知の操作集合は順序と重複を無視。操作禁止、共有状態、代替の指定は真偽値。共有の記述、資料ID、根拠となる役割、代替本文、確定後の取消経路は各0〜1,000コードポイントの文字列。
- 予算上限は 0〜1,000,000 の整数円または未入力。絞り込み・比較が予算を参照し、確定単独と説明のみでは任意。共起件数は0以上の安全な整数。資料への参照情報として提示し、判定規則には使わない。
- 検証結果はエラーのある欄とコードを返す。未確定の目的は `MISSING_GOAL`。参考文の未入力は `MISSING_REFERENCE`。未知の選択肢、型・文字数・範囲の違反は `INVALID_VALUE`。エラー時に判定を発行しない。
- 妥当な入力を確認すると、入力欄と別のプレビューに値を出す。明示評価時に確定revisionが1増える。結果に入力版1、規則版 `r2d-free-input-draft`、revision、各候補の状態・理由・確認欄を含める。確認以後の編集では古い確認を無効化し、前の確定結果と版を残す。取消で最後の確定条件に戻す。確定履歴が無い場合は初期値へ戻す。
- v1説明例の取込みは明示操作で行い、旧結果を `r2d-v1` と表示する。固定例に残る絞り込み条件と、再評価の手順を示す。自由入力で明示評価するまで旧結果を保持する。

## 判定順と固定期待値

| 優先 | 有効入力の条件 | 文章・単一UI・複合UIの順 |
| --- | --- | --- |
| 1 | 説明のみ+操作、操作禁止+操作 | 全保留 `CONFLICT` |
| 2 | 共有の対象・内容が空白 | 全保留 `MISSING_SHARED_DESCRIPTION` |
| 3 | 説明のみ+操作0 | 選択 `EXPLANATION`、両UI不採用 `UNNEEDED_CONTROL` |
| 4 | 操作または併用+操作0 | 全保留 `MISSING_OPERATION` |
| 5 | 予算操作で上限が未入力 | 全保留 `MISSING_LIMIT` |
| 6 | 操作あり、架空資料IDまたは役割が空白 | 全保留 `MISSING_EVIDENCE` |
| 7 | 代替必須または併用で代替なし | 文章不採用 `NEEDS_OPERATION`、両UI保留 `MISSING_FALLBACK` |
| 8 | 確定が含まれ取消経路なし | 文章不採用 `NEEDS_OPERATION`、両UI保留 `MISSING_UNDO` |
| 9 | 操作複数または記述された共有状態 | 文章不採用 `NEEDS_OPERATION`、単一不採用・複合選択 `SHARED_OR_MULTIPLE` |
| 10 | 操作1つ、共有不要 | 文章不採用 `NEEDS_OPERATION`、単一選択 `ONE_ACTION`、複合不採用 `EXTRA_COMPLEXITY` |

併用でUIを選択した場合はUI内の説明と文章代替の両方を提示する。入力と結果の版が異なる旧例、予算0と空、操作集合の順序・重複、共起と参考文の変更による不変、未知操作・不正型・マークアップ文字、編集中の結果保持と取消を検査する。Chromium/WebKit各7条件で固定教材の回帰と、自由入力のキーボード操作、狭幅、実測文字2倍、外部通信なしを確認。実機 Safari／VoiceOver は別工程。
