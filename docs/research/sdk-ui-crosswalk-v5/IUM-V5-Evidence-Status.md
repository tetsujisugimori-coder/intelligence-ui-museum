# 原証拠と保全
| 種別 | 現状 |
|---|---|
| V4の固定ソース・報告・原票 | GitHubから対象ファイルを取得。元ファイルを変更しない |
| V5隔離試験ログ | 開発と独立審査の記録を分離し、初回失敗を残す |
| 正規ホスト原票・実AI応答 | 未取得 |
| Actions Run/Attempt/Job/Artifact／一括原ZIP | 正式CI未実施。新規原票なし |
| Library | 本人受渡し。認定保全の代わりにしない |
| EAM | 受付・保全ともHOLD |
正式CI/Draft起票は、無条件pull_request起動4件、残予算、$20の実際の上限と停止設定、原ZIP取得、認定先容量と保持条件、独立再取得経路を確認してから。保全する際は [GPG-CI-LOG-ACQUISITION v1.0.0](https://github.com/tetsujisugimori-coder/git-preservation-gate/blob/main/docs/operations/EAM-25-Acquisition-Standard.md) に従い、Run/Attempt/Job/Artifact、固定版、ファイル名、バイト、SHA-256、CRC、時刻、失効、保全先、保持期限、別担当再取得を取得時に記録。
