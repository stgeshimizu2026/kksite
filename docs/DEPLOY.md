# デプロイ・DB移行

## Preview 12
- migration_20261226_v15_preview12.sql を適用後にデプロイ。管理者・創設者のみ有効期限変更可能。理由・変更前後・担当者を同一DBトランザクションで記録。仮会員・停止・削除対象外。支払履歴は変更しない。手動変更後の支払取消は既存の整合性チェックで拒否される場合がある。

## Preview 8 → 9
追加SQLなし。プログラムを入れ替えて再デプロイ。DBの初期化や移行SQLの再実行は不要。

## 既存v14からの移行（未適用の場合のみ、バックアップ後）
1. `supabase/migration_20261220_v15_preview.sql`
2. `supabase/migration_20261226_v15_preview4.sql`
3. `supabase/migration_20261226_v15_preview6.sql`

新規DBの場合は `supabase/initial_setup_v14_policy_fix.sql` を先に実行するというPreview 1の手順を継承し、その後上記3本を順に適用する想定です。新規DBでの通し試験は未実施。旧版の初期化SQLや reset_all_data.sql を既存DBで実行しないこと。

## 環境変数
既存の設定を保持。主要な変数は PUBLIC_SUPABASE_URL、PUBLIC_SUPABASE_PUBLISHABLE_KEY、SUPABASE_SERVICE_ROLE_KEY、MEMBER_QR_SECRET（独立した32文字以上の高エントロピー秘密値）。秘密値は公開しないこと。QR秘密値の変更は既存QRに影響します。

各移行の注意事項は [変更履歴](CHANGELOG.md) から当時の原本を参照してください。

## QR表示の確認
有効会員で表示されない場合、確認コード QR_SECRET_UNAVAILABLE は Vercel の MEMBER_QR_SECRET 設定（32文字以上、既存値を維持）、QR_NONCE_INVALID は DB の qr_nonce、QR_RENDER_FAILED は生成処理を確認。秘密値や nonce 自体は共有しないこと。
