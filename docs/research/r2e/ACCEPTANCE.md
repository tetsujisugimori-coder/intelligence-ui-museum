# R2-E データ・操作伝達研究室 受入契約 v1

[Issue #98](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/issues/98)・親 #81。起点 main `79d6fcfb8be0f3e4386fb3fce22cc168bc6848c1`。2026-12-06 JST、Work Cloud。架空の旅行予算を使い、模擬AIの入力、画面内の編集、送信前確認、明示送信、再評価を比較する。各段階は同じ画面で追跡できる。処理はページ内で完結し、実AI・外部送信・永続保存を伴わない。R1の171展示、既存分類・旧証拠・Stage 3 HOLDを保護する。

## データ仕様

- 入力は `{fixtureId, schemaVersion: 1, recordId, revision, fields}`。IDは英数字・ハイフン（1〜64字、先頭は英数字）。版は1固定、revisionは0以上の安全な整数。
- `fields` は `{budget, alerts, note, reference}` の完全集合。budgetは0〜1,000,000の整数、alertsは真偽値、noteは0〜80 UTF-16単位の文字列、referenceは1〜80 UTF-16単位の表示専用文字列。未知項目も欠落も拒否する。0、false、空文字列は既定値に置換しない。
- 編集・伝達可能なのは budget、alerts、note のみ。候補イベントは `{eventId, fixtureId, recordId, schemaVersion, inputRevision, changes}`。changesは1件以上の `{field, before, after}`。同一項目、無変更、未知・表示専用項目、型違いを拒否。公開する変更の順序は budget、alerts、note の順。プレビューには対象ID・版・変更前後を表示する。
- 受理は現在のプレビューへの明示操作のみで、確定時に再検証する。同じ画面のイベントIDだけを管理し、受理済みIDの再送は `DUPLICATE_EVENT` を優先する。未受理の古いrevisionは `STALE_REVISION`。取消は編集内容とプレビューを取り消し、履歴とrevisionを増やさない。編集後に以前のプレビューを確定できない。
- 受理時は送信記録を1件追加し、revisionを1増やす。再評価には模擬規則 `travel-budget-v1`、確定イベントID・入力revision・更新後revision、更新後予算と通知設定を明示。予算5万円未満は「節約案を比較」、5万円以上は「標準案を比較」。noteは送信内容へ含めるが、規則は変更しない。表示専用値はイベントに載せない。
- 判定順は入力外形・版・必須と型、イベント外形・版・ID・対象、重複、revision、変更件数と各フィールドの許可・型・変更前値・差分。理由コードは個別表示し、拒否は状態を変更しない。入力全体を拒否したケースでは対話操作を無効にする。

## 固定期待値

| 対照 | 期待値 |
|---|---|
| 閲覧・編集・プレビュー | 送信0件、revision据え置き |
| 変更を明示確定 | 送信1件、プレビューと同一の変更、revision +1、模擬再評価1件 |
| 取消後の確定 | 送信0件、revision据え置き、編集を原値に戻す |
| budget=0・alerts=false・noteが空 | 3値を保持し、欠落とは区別 |
| budget欠落／文字列の0／旧schema版 | それぞれ `MISSING_FIELD`／`INVALID_TYPE`／`UNSUPPORTED_VERSION` |
| 受理直後の再送 | `DUPLICATE_EVENT`、履歴とrevision据え置き |
| 異なるIDで旧revision | `STALE_REVISION`、履歴とrevision据え置き |
| 表示専用referenceの送信 | `FIELD_NOT_ALLOWED`、履歴とrevision据え置き |
| 変更前値の不一致 | `BEFORE_MISMATCH`、履歴とrevision据え置き |
| 操作が必要な理由への往復 | R2-D教材の選択理由に参照し、再評価と選択理由を区別 |

ネイティブ入力・ボタン、関連づけた見出し、可視フォーカス、読み上げ用ステータス、操作と結果を確認できる文章代替を備える。Chromium/WebKit各7条件でキーボード、375pxと320px、明暗、文字2倍、外部通信なしを検査。正式CIは固定HEADで確認する。別担当が固定版から固定期待値と回帰を確認し、必要な公式原ログ・追試証拠を本人限定の既存保管先から独立再取得して照合する。実機Safari・VoiceOverの検証は別記録。
