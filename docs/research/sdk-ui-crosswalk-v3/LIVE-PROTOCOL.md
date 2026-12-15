# 実AI追試と物理端末（未実施分）
観測済み：12月14日21:48 JSTの原対話で選択 c／円グラフがユーザーメッセージとして届き、AIが合成円グラフの構造化出力を返した。後続の分析室は提示まで。原対話、個人情報、セッション識別子は共有しない。
1. 正規の追試：同じラベルを持つ異なる一時IDを用意し、選択の正解を質問に含めず、明示確定時にだけ新鮮な短い検査番号と選択結果をモデル側へ渡す。UIに表示しただけの対照では渡さない。同じラベルを描画できてもIDが届いたことを示さない。
2. 手動連携対照：Selectで確定→選択票。本人が合成票だけ別メッセージとして送信し、次のモデル応答で検査番号・IDを照合。本人の明示送信ありのテキスト経路であり、公式SDK直結ではない。今回の新規本人送信は未実施。
3. 公式Apps SDKホスト：部品描画、MCP `ui/update-model-context` の登録、`ui/message` の新ターン開始、ツールの公開結果とウィジェット専用データを分ける。実開発ホストは、接続先・適用認証・外部送信の範囲・実効予算を事前確認し別承認。API鍵探索なし。
4. TextLink：テストホストが到達マーカーと最終URLを生成し、到達ページで実表示確認した上で結果票を返す。直接・リダイレクト・取消・404・切断・観測不能を固定試行にする。openLink/openExternalの戻り値と成功は別。到達値をモデルが答える試験の質問に答えを載せない。
5. 端末契約：添付の静的閲覧、添付のJS起動、Safari実機、VoiceOver、Windows Edge/Chrome、Linux実機とクラウドエンジンを別票。JSONの保存／開き直しと、実AI送信条件を明記。翌使用時のブラウザー状態の永続保証なし。
出典：[OpenAIのUIブリッジ](https://developers.openai.com/plugins/build/chatgpt-ui)／[OpenAIの接続手順](https://developers.openai.com/plugins/deploy/connect-chatgpt)／[MCP Apps openLink](https://apps.extensions.modelcontextprotocol.io/api/classes/app.App.html#openlink)。
