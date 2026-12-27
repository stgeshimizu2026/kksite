# 会員管理サイト — v15 Preview 18

## 更新手順
Preview 17 からの更新では追加SQLは不要です。プログラムを入れ替えて再デプロイしてください。

Preview 11 からの更新では supabase/migration_20261226_v15_preview12.sql を先に実行してください。環境変数変更は不要です。旧ファイルが残らないようにソース一式を入れ替え、Vercelへ再デプロイしてください。既存の環境変数やDBデータは保持してください。

## 開発・運用資料
- [変更履歴](docs/CHANGELOG.md)
- [デプロイ・DB移行手順](docs/DEPLOY.md)
- [過去のREADME原本](docs/history/)（旧手順を含むため、そのまま現行環境に適用しないこと）

## 構成
- `src/pages`: 画面・API
- `src/components`: 共通画面部品
- `src/lib`: 共通処理
- `src/layouts`, `src/styles`: レイアウト・CSS
- `supabase`: DBスキーマ・移行SQL
- `public`: 静的ファイル

Node.js 22 を使用。依存導入後 `npm run dev`、`npm run check`、`npm run build` を実行できます。Preview版は本番利用前に結合試験が必要です。

## Preview 16
仕様書2.0のCSV日本語列に変更。既存DBは supabase/migration_20261227_v15_preview16.sql を先に実行。旧CSVは非対応。

## Preview 17
CSV登録画面の送信状態を共通化。失敗時にファイル選択と送信ボタンを復旧し、再選択可能にする。成功時のみ一覧を再読み込み。
