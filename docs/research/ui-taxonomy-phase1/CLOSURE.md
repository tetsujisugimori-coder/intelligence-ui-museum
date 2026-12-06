# 分類研究第1期の限定完了

2026-12-06 JST、Work Cloud。[分類研究 #89](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/issues/89)・[親 #81](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/issues/81)。R1 v1の171展示について、全展示に操作・用途・部品契約の研究上の判定または保留理由を付けた。**第1期の限定完了は研究上の棚卸しと根拠の整理まで**。正式な分類版の採用、表示切替、実製品対応への昇格は次工程の審査対象。

## 対象集合と収録先

| 対象 | 展示数 | 固定成果と位置 |
| --- | ---: | --- |
| 初期試作 | 20 | [#91](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/pull/91) の固定HEAD dcbcf0cd。5ファミリー・12亜型への試作投影 |
| 残151件のうち先行部品候補 | 10 | [#94](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/pull/94)、main e09fd643。151に対し単一用途候補67・複合用途候補84が別軸で付与されている |
| 残141件のうち先行操作亜型候補 | 31 | [#97](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/pull/97)、main 79d6fcfb。#56は階層一覧の一括開閉として修正済み |
| 残110件のうち操作亜型候補・変種 | 49 | [#101](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/pull/101)、main ece20e68。操作亜型候補34展示（共通候補ID 29）、変種15展示。#63 DotsはR1転記と繰り返し挙動を別記 |
| 残61件の部品契約研究 | 61 | [#103](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/pull/103) の固定HEAD 3b44ea17。操作境界候補54、表示変種4、実製品対応保留3 |
| 合計 | 171 | 集合の重複0、欠落0 |

5行の件数は排他的な展示集合。共通候補ID、部品ファミリー、実製品の部品数は別の母数。特に #103 の「操作境界候補54」は操作を受ける面、状態と確定、結果を表示する面で比較できる展示数で、既存部品の組み合わせで説明できる例も含む。

## 照合と引継ぎ

- 固定main ece20e681a1b8f467379799efe517d70e8b38c14 からR1全171件・11分類・700関係・UNKNOWN 743を直接集計。#91の試作20件、#94の追加151件、#97の141件、#101の110件、#103の61件は各段階の残件集合に一致した。#101の研究3ファイルは審査版 dfb74f15 とmainで全バイト一致。
- #103の61行をR1の名称・旧分類・観測部品・イベントおよび元の保留行と照合した。固定ソース20ファイルのSHA-256、各行のアンカーにある記号、比較先の展示IDを確認。#103のmainへの収録状況と正式CI・限定受入は同PRの記録を参照する。
- #89では第1期の対象範囲を上記で閉じ、次期の新分類設計と旧分類対応表を独立レビュー対象とする。全件に候補を付けることを採用条件にせず、未確定の契約と根拠を表示できるようにする。
- #91は試作限定技術PASS。旧同梱manifestに旧画像パス8件の不一致があるため、その形式はFAIL、保全全体はPARTIAL。原物と訂正票を併存させ、アクセス権・移動等の変更時に再確認する。製品同等性の保留3件、実機Safari・VoiceOver、非公開内部仕様のUNKNOWNも次の確認範囲に残す。

R1 v1とR2-Aの固定版を参照用正本とし、Stage 3 HOLD、v10製品受入NO、#46 SUSPENDED、#72 OPENを維持する。

## 第1期の限定完了確認

2026-12-06 JST、Work Cloud。#103は固定HEAD `c7ffc300` で正式CI 5/5ワークフロー・10/10ジョブ、独立審査・原票再取得照合を通過し、main `b069a2729bb1a68f31038d9a95b024a8232f7ed4` に研究・設計資料として限定統合済み。これにより第1期は171展示の棚卸しと根拠・保留の記録を完了。実製品対応の保留、新分類案のパイロット、全件移行は次期判定として扱う。
