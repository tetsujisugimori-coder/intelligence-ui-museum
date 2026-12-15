# UI Interaction Result Schema 0.1（研究案）
- イベント本体は必須：eventId／sessionId（合成ランダムID）、turnId、seq、generation、componentId・componentType、operation、issuedAt（UTC ISO8601ミリ秒）、origin・environment、selectionId・label（リンクの場合null）、before・after。版 `schema: 0.1` は記録外枠に記録。自由記述、メール、Cookie、認証情報、実アカウントを受付けない。
- 状態は `year`（2025または2026）・`selected`（a,b,c）・整数 `threshold`（-30〜50）・`panels`（prior/threshold一意）の閉形式。選択の確定では選択項目以外を変えない。状態差の照合はローカル合成に限定し、一般のJSON正規化や外部署名は仕様外。
- 段階は request / execute / verify / cancel / restore を別記録。明示的な phase, status, evidence, error, at。REJECTED/UNKNOWN/HOLD/FAILED を成功に含めない。現在の番号、前状態、世代、ターン、ID-表示名対応、許可した部品種別を確認。重複、取消、旧処理、別対話を拒否。署名・ドメイン間真正性・サーバーの結果保証はしない。
- リンク系列は presented → activated → requested → started → rendered → content → delivered → interpreted。ローカル経路は `srcdoc` の隔離フレームの個別マーカーを検査。合成のリダイレクト／断線を、実ネット測定とは区別。初期空フレームのロードを結果には数えない。
- IIE本体はExecution Trust Lab #25。Museumは入力契約、表示、証拠強度の説明、適用試験を担当。署名検証や実行権限システムを重複実装しない。
