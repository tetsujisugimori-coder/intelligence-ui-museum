# 別担当による独立技術審査（2026-12-14 JST）

別エージェント3役：公式資料照合、Museum既存実装、独立審査。実装担当は公式見本の制作。別担当の照合は同一Dot Cloud内の読み取り専用作業域またはGitHub読取経路で実施し、第三者認証・物理独立ではない。

- 公式：29/29の全runtime名集合、npm内のJavaScriptと型定義とタグの公開名が一致。npm SHA-512はregistryのintegrity一致。公式資料担当が866/866の埋め込み原文をGit固定版と照合。実行時API 842、裸名841、ドット27、型44、CSSは別。文書が言及するModalは現行npm公開APIではない。
- Museum：R1・v11のID、名称、分類171/171。v10ではJSXにも現れる6系統の直接利用を確認。v11の19スクリプトに公式npmを直接解決するコードなし。独立契約14/14（故障対照7件を含む）。
- 台帳の独立故障対照6/6：アイコン欠落、同名Menuの衝突、非公開Modalの混入、展示ID改変、SelectControl間接利用の直接扱い、逆引き破損を拒否。
- P2修正：CopyButton→CopyTooltipを誤って依存とした。公式ソースからCopyButton→Button/Animate、CodeBlockBase.CopyButton→CopyButtonへ訂正。別担当が修正後の関係を確認。
- P2修正：DatePickerの必須書式、Buttonの色、行数の型、Badge variantの型が不足。独立tsc再実行がGREEN。
- 配布試験RED→GREEN：file:内のsandbox付き枠からv11の別ファイルを取得できない経路を検出。派生プレビューは固定JS/CSSを埋込、別担当が19 JS +17 CSSを逆変換し元のHTML・36素材と全バイト一致を確認。HTML自体は派生物であり原本ではない。公式ラボに明示的head/UTF-8を付け、2MBのmoduleが文字コード宣言より先に入るREDを修正。
- 作成担当の実Chromium実行：公式40/40（前段34/34）、比較32/32。独立担当自身は使い捨てブラウザープロファイル作成不可で再実行NOT_TESTED。WebKit・物理iPhone・Windows・スクリーンリーダーはNOT_TESTED。
