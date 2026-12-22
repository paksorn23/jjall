# JJAll Developer Package v53

Snapshot date: 22 December 2026 (Asia/Bangkok)  
Source commit: `9c639c4a5fc2302ad2f108719007f7ac15179103`  
Live site: `https://jjall.co`  
Admin: `https://jjall.co/admin`

This package contains the latest source code for the public family-pilot version of JJAll. It excludes production secrets, passwords, OAuth private values, push private keys, and customer/order database records.

## Current scope

- Responsive orange storefront with the existing product catalog and images.
- Guest checkout using contact name and phone number; no customer login is required.
- Google sign-in for the owner and allowlisted family accounts.
- Owner/family order management and phone-confirmation workflow.
- No stock validation or stock deduction.
- No driver assignment workflow.
- PWA installation for iPhone and Android.
- Encrypted Web Push notifications for authorized owner/family devices.
- Notification title: `[JJALL] <total quantity> <unit>`.
- Notification body: customer name, total order value, and customer phone number.
- Notification action opens the matching order and presents a call button.
- Pilot and live records remain separated by runtime mode.

## Source layout

- `frontend/`: storefront, admin UI, PWA manifests, service worker, styles, and catalog images.
- `worker/index.mjs`: Cloudflare Worker APIs, catalog, authentication, orders, and Web Push.
- `drizzle/`: D1 database migrations, applied in numeric order.
- `scripts/build.mjs`: generates the deployable Worker bundle.
- `scripts/test.mjs`: in-memory integration and security regression tests.
- `.openai/hosting.json`: identity and bindings for the existing hosted JJAll Site.

## Build and test

Node.js 24 or newer is required because the test suite uses `node:sqlite`. There are no npm dependencies.

```sh
npm run build
npm test
```

The build output is `dist/server/index.js`. The test suite mocks external OAuth, SMS, LINE, and Push network calls and does not submit a real order.

## Important security notes

- Never commit `.env`, `.dev.vars`, OAuth secrets, VAPID private keys, or real customer exports.
- Keep `GOOGLE_CLIENT_SECRET` and `WEB_PUSH_PRIVATE_JWK` server-side only.
- Web Push notifications intentionally contain customer name and phone number. Advise store devices to hide notification previews while locked.
- The notification action is not a direct telephone link on every operating system. It opens the protected matching order, where the authorized user can tap the phone button.
- Preserve authorization checks on every owner/family API route.
- Do not use the contact phone number as authentication or order-recovery proof.
- Keep pilot mode enabled until physical-device testing is complete.

See `DEPLOYMENT.md` for configuration and release instructions.
