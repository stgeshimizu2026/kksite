今回の修正内容

1. プラネタリウム予約後の画面遷移を修正
   - 予約APIが「プラネタリウムの申し込みを受け付けました。」という本文だけを返して画面が止まる問題を修正。
   - 予約成功後は、予約元の画面（選択した日付を含む）へHTTP 303で遷移。
   - 不正な遷移先は予約状況画面へ戻す。

2. 会員情報管理画面の不要な文言を削除
   - 「創設者は創設者権限の変更とパスワード再設定もできます。」を削除。

3. 日本時間（Asia/Tokyo）に統一
   - datetime-localで入力された日時を日本時間としてISO化。
   - 管理画面の日時入力欄を日本時間で表示。
   - 会員予約、利用履歴、操作ログ、イベント表示等の日時表示を日本時間化。
   - 年月・月間予約上限の判定を日本時間基準に修正。
   - イベント対象年齢・学年判定の現在日付取得を日本時間基準に修正。
   - プラネタリウムのDB側の開始・終了判定は既存のAsia/Tokyo指定を維持。

4. 注意
   - Supabase Authのパスワードそのものを表示する仕様にはしていません。創設者は再設定できますが、現在のパスワードは表示されません。
   - npm installは実行環境の時間制限により完了できず、npm run buildによる完全なビルド確認は未実施です。


2026-10-02 v4 changes
- Removed the dynamically added Back button after capacity errors.
- A member whose own membership has expired can still reserve a planetarium program for children whose expiry is valid on the program date.
- The calendar now marks a date reservable when either the member or at least one child is valid for that program date.
- The planetarium reservation API and database RPC check the member expiry only when the member本人 is selected.
- Run supabase/migration_20261002_planetarium_child_booking_parent_expired.sql in Supabase SQL Editor.
