# Deployment guide

## Runtime

The app runs as a Cloudflare-compatible ES module Worker with a D1 binding named `DB`. Build first:

```sh
npm run build
```

Deploy `dist/server/index.js` together with the generated hosting metadata and database migrations. If moving away from the existing ChatGPT Site, replace the project identity in `.openai/hosting.json` rather than accidentally deploying over the current JJAll project.

## Database

Apply migrations in numeric order from `drizzle/0000_lamai.sql` through `drizzle/0009_web_push.sql`. On an existing database, apply only migrations not already recorded by the hosting platform. Back up production data before any migration.

## Required production configuration

Set runtime values through the hosting provider's secret/environment interface. Do not place their values in source files.

- `LAMAI_PUBLIC_PILOT=true`
- `LAMAI_LIVE_MODE=false`
- `GOOGLE_ONLY=true`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET` (secret)
- `GOOGLE_OWNER_EMAIL`
- `WEB_PUSH_PUBLIC_KEY`
- `WEB_PUSH_PRIVATE_JWK` (secret)

The Google OAuth redirect URI for the current domain is:

```text
https://jjall.co/auth/google/callback
```

The public and private Web Push keys must be one matching P-256 key pair. Retain the private key securely; rotating it requires devices to subscribe again.

Legacy LINE and phone-OTP settings remain in the compatibility code but are not required for the current customer or owner workflow.

## Acceptance test

1. Keep pilot mode enabled.
2. Open `/admin` on an allowlisted owner or family account.
3. Install JJAll from Safari's Add to Home Screen on iPhone, or Chrome's install option on Android.
4. Open **Mobile notifications**, grant permission, and send a test notification.
5. Submit a fictional pilot order from a separate browser.
6. Confirm the notification shows `[JJALL]`, the total quantity, customer name, total value, and phone number.
7. Tap the notification and confirm the protected order opens with a call button.
8. Verify an unauthorized Google account cannot open the order.
9. Test opt-out, logout, family-account removal, duplicate submission, cancellation, and delivery status.
10. Do not enable live orders until device testing and the store's operational checklist pass.

## Known limitations

- Push delivery is controlled by the browser/OS and cannot be guaranteed.
- iPhone may not display a notification action button; tapping the notification opens the order with the call button.
- Notification previews may expose customer contact data on a locked device unless the device is configured to hide previews.
- Scheduled reminder notifications and backup email alerts are not enabled.
