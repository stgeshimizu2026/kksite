Deployment update

1. Deploy the site files.
2. In Supabase SQL Editor, run:
   supabase/migration_20261002_planetarium_participants.sql
3. The migration adds child_id to planetarium reservations and replaces the old participant uniqueness rule.
4. Test:
   - founder role change asks for the founder permission password only on save
   - child renewal appears when the child is within the renewal window or expired within the grace month
   - expired member cannot reserve events
   - expired child cannot reserve events or planetarium programs
   - planetarium reservation can select self, one or more children, or both
   - reservation status shows the participant name

Founder role DB migration
- Run supabase/migration_20261002_founder_role_constraint.sql in Supabase SQL Editor before setting profiles.role to founder.
- The existing database schema may still have the older role CHECK constraint that only allows member/staff/admin. Without this migration, setting founder will fail and the value will not be saved.
