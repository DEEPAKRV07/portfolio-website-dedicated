# Owner setup and content publishing

## Browser workspace

Open `?studio` on the development server to edit projects, experience, education, skills, contact information and workshop layout. Add or edit a record, connect related records, save the draft, then select **Preview draft**. **Return to Studio** retains the session. Publish locally to see that browser’s new public snapshot. The production build with no backend serves the bundled records and disables editing.

The versioned JSON export includes content, layout, relationships and asset references. Keep original media files with your backup. Browser media bytes live in IndexedDB, and clearing site data removes that local copy. Earlier portfolio backups can restore their content into the current portfolio. The current site uses the workshop’s own geometry, topology and navigation.

## Configure shared owner access

1. Provision a dedicated Supabase project for this portfolio. Enable email/password and authenticator-app MFA (TOTP enrollment and verification). Set the intended site origin and permitted redirects. Create and confirm the owner account, then disable public self-signup if it is unused.
2. In that project's SQL editor run [the base schema](../supabase/migrations/202610200001_portfolio.sql) once, followed by [the owner migration](../supabase/foundry-owner.sql). The latter changes the write policies and storage permissions. Apply both to the dedicated project.
3. Copy the owner UUID from Authentication → Users. Execute the following in the SQL editor after replacing the placeholder.

```sql
insert into public.portfolio_owners (user_id)
values ('<owner-user-uuid>'::uuid)
on conflict do nothing;
```

4. Configure `VITE_SUPABASE_URL` with the HTTPS project origin and `VITE_SUPABASE_ANON_KEY` with its **public publishable key**. For local development use an untracked `.env.local`. Restart Vite after changing configuration and rebuild before testing a release artifact. Server secrets and credentials belong outside the frontend.
5. Sign in to Studio, add the displayed setup key to an authenticator and enter its six-digit code. Subsequent sessions ask for the existing factor. The database requires both membership and an MFA-verified session to write. Sessions live in memory. For a lost authenticator, use the project administrator's identity recovery procedure and remove the lost factor only after independently confirming the owner. Enroll a fresh factor at the next sign-in.
6. Make a draft edit, add private media, then preview. Publish and read the new record in a second, signed-out browser. The server checks the revision, filters hidden records, and saves the publication and recoverable version in one transaction. If another session saved first, export the current edits, reopen Studio, merge and save against the fresh revision.
7. In version history, restore a previous version to the draft, inspect it, then publish it to roll back. Repeat the guest read. Verify a non-owner, a signed-out client and an owner without MFA all fail to write. Check the draft asset cannot be read as a visitor until published, and requests for a fresh signed URL fail after unpublishing. An already issued media URL may remain valid until its one-hour expiry.

## Storage and models

Studio uploads under the owner's folder in the private `foundry-assets` bucket. A public record or visible workshop exhibit grants readers access to request a time-limited URL. A GLB must be self-contained. Studio validates the model, normalizes its size for the workstation, and offers a phone fallback. Files and document review stay on the device in local mode.

The local [verification report](neural-foundry/candidate/RESULTS.md) distinguishes browser workflows, actual database policies and hosted service checks. No hosted portfolio project has been supplied or provisioned.

The build writes response headers to `dist/_headers` for hosts supporting that format. The production preview serves the same policies. The frame policy permits the Kaatchi website, and the connection policy includes the configured Supabase origin at build time. On a host that ignores this file, configure these headers in its dashboard and verify the deployed responses.
