# iPhone実機試験ポータルの準備

2026-12-06 JST、実装と自動確認はWork Cloud。実機試験はWork LocalとiPhoneを使用します。リポジトリのルートから `python scripts/research/iphone-common/package.py <固定Git SHA> <新規配信用フォルダ>` を実行します。固定版の必要な研究資料とSHA目録が作られます。配信用フォルダをLANで短時間配信し、iPhoneで `/docs/research/iphone-common/` を開きます。機種などは手入力し、画面では初期値をNOT_TESTEDとして表示します。判定・観測を入力して、試験票をダウンロードできます。
IP-04はLAN HTTPSとiPhoneで信頼済みの証明書を用意してから実施します。IP-05・IP-06はLAN HTTPでも開始できます。ポータルはコンテキストを確認し、Web Cryptoを利用できない場合はIP-04をBLOCKEDとして扱います。実機の合否と証拠は所有者が実操作した後に記録します。
