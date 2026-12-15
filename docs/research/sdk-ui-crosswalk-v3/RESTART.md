# 再開
`python build.py` で隔離操作版を生成。図鑑はリポジトリを指定して `python build-catalog.py --repo PATH --out PATH --payload PATH`（payloadには配布Windows ZIPの official-v1.html と THIRD_PARTY_NOTICES.txt）。V2固定資料と最新監査時点の固定LOCKを参照。研究ブランチには大容量の派生図鑑や旧SDKパッケージの再複製を載せず、本人用ZIPのハッシュで対応させる。HTMLはWindowsでソフト追加不要。Archive/Libraryは同じ意味ではない。
## 作業主体・環境
2026-12-15 19:21–19:26 JST、Dot Cloud Linux。root：実装・報告・固定・提出。ium3catalog：図鑑専任。ium3audit：固定資料、ワークフロー、共有先。ium3observe：原対話と公式ルート（公開用に伏せる）。ium3review：独立試験。同じCloud・同じアカウント。Git 2.56.1、Python 3.12.16、Node 24.24.0、Chromium 141.0.7390.0、WPE 26.5。実行の単位は各原票名と時刻で識別。正式CIのRun IDなし。
旧初回、試験器側の失敗、製品側の失敗、修正後を同じファイルに上書きしない。
