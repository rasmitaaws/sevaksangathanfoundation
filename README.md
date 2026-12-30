# Sebhak Sangathan Foundation — Netlify edition

Responsive English/Odia public website with activity gallery, YouTube embeds, events, volunteer/contact/donation forms, Netlify Functions + Blobs persistence, and a password-protected admin dashboard.

## Deploy configuration
- Build command: leave blank
- Publish directory: `. ` is not valid; use repository root `.`
- Functions directory: `functions`
- Node 20+
- Dependency: `@netlify/blobs`

## Required Netlify environment variables
Set both in Site configuration → Environment variables before enabling admin:
- `ADMIN_PASSWORD`: a long, unique password
- `SESSION_SECRET`: an independent random value with at least 32 characters

Do not commit secrets to GitHub. Admin: `/admin/`.

## Admin features
- Review contact and volunteer submissions.
- Review donation payment references and manually set NEW / PENDING / VERIFIED / REJECTED / REVIEWED status.
- Edit mission, vision, activity cards, gallery HTTPS image URLs, events and YouTube video links.
- Admin login uses a signed eight-hour session token. Keep the password private.

## Donations and compliance
- The donation form records donor and payment-reference information only; it is not a payment gateway.
- Transfers must be independently reconciled against the Foundation's bank/UPI statement before marking VERIFIED.
- Bank/UPI details are intentionally not displayed until the Foundation supplies and confirms them.
- The site displays the provisional 80G URN and approval period. It does not issue statutory 80G certificates or guarantee a deduction.
- Automatic email and PDF receipt delivery are not enabled in this version; configure and test a compliant mail/receipt workflow before advertising it to donors.

## Media and privacy
- Existing repository logo and photographs remain referenced by the public page.
- Admin gallery management accepts public HTTPS image URLs; direct binary uploads are not implemented in this version.
- Submissions are stored in Netlify Blobs. Review access and retention periodically, restrict administrator access, and publish an appropriate privacy notice before collecting real donor data.
- Check your Netlify plan limits and current usage before relying on Blobs for high-volume data.

## Local development
```bash
npm install
npx netlify dev
```
