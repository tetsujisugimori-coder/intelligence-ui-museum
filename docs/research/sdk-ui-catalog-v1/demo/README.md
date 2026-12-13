# 公式 SDK UI 実動作ラボ（隔離研究版）

`official-lab.html` を通常のPCブラウザーで開く。検索欄に `Popover` または「補助パネル」と入力すると該当見本だけを表示する。見本への直リンクは同ファイルの `#Popover` 等。色テーマは上部のボタンから切替、リロードすると初期状態から始まる。操作版が開けない場合は別添の静的図鑑を参照。ChatGPTアプリ内プレビューのサポートやiPhone Safari動作は未確認。

- 公式 npm `@openai/apps-sdk-ui@0.2.2` の直接インポート。独自再現のテストに読み替えない。
- 見本：29系統、Icon以外のルート名付きコンポーネント40件、Icon名745件（名前検索・見本レンダー）。入れ子スロットの全機能・全状態の操作試験を含まない。各見本の状態や文言を設定するラッパーはMuseum独自。ChatGPTの内部部品や実AIを再現していない。
- React / React DOM 19.0.0、Tailwind / Tailwind Vite 4.0.17、Vite 6.4.5。ロックは既存v10から再利用してこの隔離用に固定し、公式SDK本体・Museum本体は編集しなかった。
- ファイルとして配る見本はインラインのJS、CSSと同梱フォントを使用。画像は教材SVG。リンクは任意操作でのみ開く。書込みや外部連携はない。明示的なコピー操作のみ合成文字をクリップボードへ書き込むことがある。ブラウザーによってクリップボード API が利用できず、表示はコピーの保証にならない。
- OpenAI Apps SDK UIはMIT。第三者表示は `THIRD_PARTY_NOTICES.txt`。コード・ライセンス固定URL https://github.com/openai/apps-sdk-ui/tree/5a30ccba75283dd826ee99dfc506d87fde420a9f
- ビルド手順: Node 24.24.0 / npm 11.21.3、`npm ci --ignore-scripts --no-audit --no-fund`、`npx --no-install vite build`、`python bundle-inline.py`。別環境のビルド全バイト一致は未確認。元のVite出力は必要に応じてローカルHTTPで閲覧可。
