# Sebhak Sangathan Foundation — Netlify edition

Responsive English/Odia public website, volunteer/contact/donation submission endpoints, Netlify Blobs persistence, and password-protected admin dashboard.

## Netlify deployment settings
- Publish directory: `. ` (repository root; configure as `.`)
- Functions directory: `functions`
- Node 20+
- Install dependency: `@netlify/blobs`

## Required environment variables
Set these in Netlify → Site configuration → Environment variables:
- `ADMIN_PASSWORD`: long unique administrator password
- `SESSION_SECRET`: independent random secret (at least 32 characters)

Do not commit secrets. Admin is at `/admin/`. Submissions are stored in Netlify Blobs.

## Important operational notes
- Netlify Blobs is used for content and form submissions; confirm the site's plan/usage limits before relying on it for high volume.
- Donation form only records payment references. It does not collect money, verify transfers, issue statutory 80G certificates, or automatically email receipts.
- Provisional 80G approval is displayed with its URN and approval period. Tax claims remain subject to applicable law and approval conditions.
- Bank/UPI details intentionally remain unpublished until confirmed by the Foundation.
- Gallery images can be managed by adding publicly reachable image URLs in the admin panel. Existing repository assets are preserved.
- Configure a mail provider separately before promising automatic email notifications.
