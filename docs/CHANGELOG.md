# 変更履歴

## Preview 18
- イベント・プラネタリウム管理画面の上下に戻るボタンを追加。CSVの日付・時刻をExcel向けのスラッシュ区切り・ゼロ省略に対応。旧日付形式も受付。DB変更なし。

## Preview 17
- イベント・プラネタリウムCSV送信処理を共通化。失敗時の再選択、再送信、通信エラー表示、二重送信抑止、成功後の一覧更新。DB変更なし。

## Preview 15
- トップと既存ログインURLを共通LoginPanelに変更。新規会員登録ボタンと登録画面の戻るリンクを追加。公開イベント・スタッフ登録経路・認証APIは維持。追加SQLなし。

## Preview 14
- 管理者一覧から資格停止・解除・QR再発行、スタッフ基本情報編集、確認ダイアログ、スタッフ編集のエラー時入力保持を追加。メール変更・退会復元・全画面点検は未対応。追加SQLなし。

## Preview 13
- スタッフ会員情報確認画面にスタッフメニューへ戻るリンクを追加。DB・API変更なし。

## Preview 12
- migration_20261226_v15_preview12.sql を適用後にデプロイ。管理者・創設者のみ有効期限変更可能。理由・変更前後・担当者を同一DBトランザクションで記録。仮会員・停止・削除対象外。支払履歴は変更しない。手動変更後の支払取消は既存の整合性チェックで拒否される場合がある。

## v15 Preview 11 (2026-12-26)
- 会員印刷から旧子ども欄と取得処理を削除。戻るボタンを追加（印刷対象外）。
- QR署名秘密値の実行時環境変数対応、日付判定統一、生成失敗の確認コード追加。資格制限維持。DB変更なし。実環境でのQR復旧は未確認。

## v15 Preview 10 (2026-12-26)
- 支払履歴の共通表示部品を追加。日本時間の年月日・時分、支払方法の日本語化、金額の桁区切り、訂正・取消・返金履歴を分けて表示。
- 担当者・理由はスタッフ・管理者のみ表示。DB・API変更なし。Preview 9の修正を継承。
- Astroビルド・ブラウザ試験未実施。

## v15 Preview 9 (2026-12-26)
- README原本20件を docs/history に保存し、現行README・デプロイ手順・履歴索引を整備。
- 管理者会員一覧の会員ID見出し・値を折り返さず、横幅不足時は一覧内で横スクロール。
- DB・API変更なし。Astroビルド・ブラウザ試験未実施。

## 過去の変更記録（原本）

- [README.md](history/README.md)
- [README_CHANGE.txt](history/README_CHANGE.txt)
- [README_CHANGE_20261002_EXPIRY_EVENT.txt](history/README_CHANGE_20261002_EXPIRY_EVENT.txt)
- [README_CHANGE_20261002_PLANETARIUM.txt](history/README_CHANGE_20261002_PLANETARIUM.txt)
- [README_CHANGE_20261006_MEMBER_GUARDIAN.txt](history/README_CHANGE_20261006_MEMBER_GUARDIAN.txt)
- [README_CHANGE_20261006_MEMBER_MENU.txt](history/README_CHANGE_20261006_MEMBER_MENU.txt)
- [README_CHANGE_20261220_V10.txt](history/README_CHANGE_20261220_V10.txt)
- [README_CHANGE_20261220_V11.txt](history/README_CHANGE_20261220_V11.txt)
- [README_CHANGE_20261220_V12.txt](history/README_CHANGE_20261220_V12.txt)
- [README_CHANGE_V13.txt](history/README_CHANGE_V13.txt)
- [README_CHANGE_V14.txt](history/README_CHANGE_V14.txt)
- [README_CHANGE_V15_PREVIEW1.txt](history/README_CHANGE_V15_PREVIEW1.txt)
- [README_CHANGE_V15_PREVIEW2.txt](history/README_CHANGE_V15_PREVIEW2.txt)
- [README_CHANGE_V15_PREVIEW3.txt](history/README_CHANGE_V15_PREVIEW3.txt)
- [README_CHANGE_V15_PREVIEW4.txt](history/README_CHANGE_V15_PREVIEW4.txt)
- [README_CHANGE_V15_PREVIEW5.txt](history/README_CHANGE_V15_PREVIEW5.txt)
- [README_CHANGE_V15_PREVIEW6.txt](history/README_CHANGE_V15_PREVIEW6.txt)
- [README_CHANGE_V15_PREVIEW7.txt](history/README_CHANGE_V15_PREVIEW7.txt)
- [README_CHANGE_V15_PREVIEW8.txt](history/README_CHANGE_V15_PREVIEW8.txt)
- [README_DEPLOY.txt](history/README_DEPLOY.txt)

## Preview 16
仕様書2.0のCSV日本語列に変更。既存DBは supabase/migration_20261227_v15_preview16.sql を先に実行。旧CSVは非対応。
