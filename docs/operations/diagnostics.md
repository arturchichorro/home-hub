# Application diagnostics

The API emits stable error codes, controlled operation names, fixed catalogue
messages and validated repository-relative source locations. No raw SQL, error
prose, request bodies/arguments, full stacks or arbitrary request IDs are logged.
HTTP operations describe the endpoint: `database.readiness` measures a health
check, not a user's action. The API logs at most one successful Docker readiness
probe per minute per process. Failed probes and manual `/api/health` or
`/api/ready` requests are not sampled by the API. A named Zero query or mutation
can fail even when the HTTP envelope returns 200. Selected failed actions carry a separate allowlisted
`zeroAction` (for example `calendar.habit`), not argument values or client-supplied
names. An approved mutation emits `zero_mutation_succeeded` after Zero's
per-mutation commit receipt, not for rollback, rejection or already-processed
requests. The collector adds a fixed `zeroActionLabel` such as “Saved calendar
habit attachment”. Acceptance can include an idempotent save; it does not certify
that values changed. User IDs, record IDs, arguments and returned data are not
included. No activity records are added for reads or navigation.

Authentication before dispatch and commit failures without a known action
remain unnamed. A browser crash after a successful write is not observable from
these server logs alone.

The catalogue lives in `packages/shared/src/diagnostics.ts`. After source changes,
run `pnpm diagnostics:generate`, then format the generated source inventory
with Biome. This also regenerates Alloy’s exact action allowlists. Historical paths/maximum bounds remain readable; locations
are useful evidence, not cryptographic attestation. Existing HTTP/transaction
responses are preserved; failures cannot be diagnosed from arbitrary exception text.

This layer does not configure Cloud, change production logging drivers, add
credentials, or activate a collector. Collection/deployment and agent access are
separate dependent changes. No database migration or replica reset is needed.
