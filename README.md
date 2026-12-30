# Sebhak Sangathan Foundation — Netlify edition

Responsive English/Odia public website with activity gallery, YouTube embeds, events, volunteer/contact/donation forms, Netlify Functions + Blobs persistence, and a password-protected admin dashboard.

## Deploy configuration
- Build command: leave blank
- Publish directory: repository root (`.`)
- Functions directory: `functions`
- Node 20+
- Build command: `npm run build`; publish directory: `dist` (server functions remain outside the published directory)
- GitHub Actions validates JavaScript syntax and builds the static site on pushes and pull requests.
- Dependency: `@netlify/blobs`

## Required Netlify environment variables
Set in Site configuration → Environment variables:
- `ADMIN_PASSWORD`: long, unique administrator password
- `SESSION_SECRET`: independent random value with at least 32 characters

Optional email delivery:
- `RESEND_API_KEY`: Resend API key
- `RECEIPT_FROM`: sender address on a domain verified with Resend

Never commit secrets to GitHub. Admin: `/admin/`.

## Admin features
- Review contact and volunteer submissions.
- Review donation references and manually set NEW / PENDING / VERIFIED / REJECTED / REVIEWED status.
- Upload JPEG, PNG and WebP activity photos up to 4 MB each; files are stored in Netlify Blobs.
- Edit mission, vision, activity cards, gallery, events and YouTube video links.
- Generate a PDF acknowledgement only after marking a donation VERIFIED.
- Optionally email the PDF using Resend when its API key and verified sender are configured.

## Donations and compliance
- The donation form records donor and payment-reference information only; it is not a payment gateway.
- Transfers must be independently reconciled against the Foundation's bank/UPI statement before marking VERIFIED.
- The generated PDF is an internal donation acknowledgement, not a statutory 80G certificate and not a guarantee of tax deduction.
- Bank/UPI details are intentionally not displayed until the Foundation supplies and confirms them.
- Tax treatment is subject to applicable law and the conditions of the provisional approval.

## Media and privacy
- Existing repository logo and activity photographs are retained.
- Uploaded gallery images are stored in Netlify Blobs and served through the site's API.
- Submissions and content are stored in Netlify Blobs. Restrict administrator access and publish an appropriate privacy notice before collecting real donor data.
- Check current Netlify plan/usage limits and test storage persistence before relying on it for high volume.

## Local development
```bash
npm install
npx netlify dev
```
