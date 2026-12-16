# UI Interaction Result 0.2 — 合成経路限定
V3の0.1（before/after・phase/status）の研究を参照。0.2のclosed contractは入力要求のみ。確定要求は、実行・検証状態が未実行・未検証である必要がある。受理後も「実AI実行」「外部検証」とはならない。値と条件はこの経路ではnullとし、データはホスト許可リストから選ぶ。承認条件の自由記述は別の架空工房内メモリだけに止める。
- ID群：sessionId/turnId/uiId/componentId/actionIdで対象を特定。revisionで表示票の世代、eventIdで再送抑止、sequenceで順序を照合。状態の移行は新しいターンとして処理。
- selectedIdとdisplayLabelは別。確定票のIDを照合し、表示名だけでは推定しない。IDはa/b/cの合成許可リスト。timestampはUTC ISO 8601ミリ秒・履歴用、信頼できる署名時刻とはしない。
- V3からの簡易変換は旧selectionId/labelと明示contextのみ取り込む。常に未回答の票を生成し、移行が実行許可にならない。同一契約ではない。null、不明、別セッション、未確定、不正値、重複は拒む。
- 未実装：署名、外部アプリ認証、URL取得、永続化、既存全イベントフェーズの移行、エンドツーエンド実行保証。生の個人データや秘密情報を記録しない。
