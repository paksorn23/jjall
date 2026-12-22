# Changelog

## v53 — 22 December 2026

- Changed the Push title to `[JJALL] <total quantity> <unit>`.
- Removed `[test]` and “new order” wording from the Push title.
- Push body now lists customer name, total value, and customer phone number.
- Preserved the notification action that opens the protected order and call button.
- Confirmed split lines for multiple ponds are summed into the total quantity.
- Regression tests passed for catalog, checkout, roles, Google authentication, order isolation, Web Push encryption, VAPID signing, duplicate-order protection, logout revocation, and notification content.

## v52

- Added customer name, quantity, total value, phone number, and order contact flow to Push notifications.

## v51

- Added installable PWA files and encrypted Web Push for owner/family devices.
