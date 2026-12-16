# 独立技術審査
実装とは別担当、同一Dot Cloud。物理機器ではない。
- 初回独立Chromium 49/51：200%文字で320pxと390pxの見出しが横にあふれた。H1折返しとレイアウト改修。再試験は項目を追加してChromium/WPE 138/138。対象操作HTML SHA-256 17f8ee43e048645c3de7a78c3459787abe78387f8100ad8d60ac5355f7fd0f9e、独立原票 independent-browser.json を参照。初回原票は別担当記録。
- core初回：空の条件・未知の判定・同一IDを複数含む行が受理された（approval-initial.txt）。closed contractに変更。実装者Node 21/21。V3と混在させない。
- JSON Schema 初回：既定FormatCheckerでは不正な暦日が拒否されなかった。厳密なUTC日付チェッカーを適用し再試験。スキーマ外の文脈照合はNode。原票 schema-initial.log／schema-validation.log。
- 物理・実AI・SDK直結・正式CI・正式保全は対象外。
