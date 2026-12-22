# Notes for AI coding agents

- Read `README.md`, `DEPLOYMENT.md`, and the existing tests before editing.
- Preserve the current public pilot and data separation unless the owner explicitly authorizes live mode.
- Never add secrets, customer exports, or real credentials to the repository.
- Preserve server-side owner/family authorization and same-origin checks.
- Do not reintroduce stock checking, stock deduction, driver assignment, or mandatory customer login without explicit instruction.
- Treat customer name and phone number as private data.
- Run `npm test` after source changes and add regression coverage for changed behavior.
- If migrating domains, update the application domain, Google callback configuration, and PWA behavior together.
