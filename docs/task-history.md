# Home Hub task history

This document records completed delivery phases. It is a historical reference,
not an active backlog. Current commitments belong in [Tasks](./tasks.md), while
optional future work belongs in [Backlog](./backlog.md).

## Phase 1: workspace and static web page

- [x] Create the pnpm workspace and root TypeScript configuration
- [x] Create `apps/web` with React and Vite
- [x] Render a static page
- [x] Create `apps/api` with Hono on Node.js
- [x] Expose and verify `GET /api/health`
- [x] Create the initial `packages/database` and `packages/shared` boundaries
- [x] Verify type-checking, development servers, and builds
- [x] Explain the Phase 1 checkpoint in my own words
- [x] Commit Phase 1

## Phase 2: configuration and PostgreSQL

- [x] Add root `.env.example`
- [x] Add validated API runtime configuration
- [x] Use validated config for the API port
- [x] Load local root `.env` for development
- [x] Run PostgreSQL locally with logical replication
- [x] Define the initial Drizzle schema
- [x] Generate, inspect, and apply the first committed SQL migration
- [x] Complete the Phase 2 checkpoint and commit

## Phase 3: normalization

- [x] Implement and test username normalization
- [x] Implement and test item-name normalization
- [x] Complete the Phase 3 checkpoint and commit

## Phase 4: authentication

- [x] Add auth environment configuration
- [x] Add `users.updated_at` and `refresh_tokens`
- [x] Implement and test Argon2id password helpers
- [x] Implement and test access-JWT signing and verification
- [x] Implement and test opaque refresh-token generation and hashing
- [x] Add the exported Drizzle database-client boundary
- [x] Define signup validation and session-cookie policy
- [x] Implement and test signup service logic
- [x] Wire and test `POST /api/auth/signup`
- [x] Define login credentials and failure policy
- [x] Implement signup and login services with Argon2id
- [x] Wire and test `POST /api/auth/login`
- [x] Issue access JWTs from signup and login services
- [x] Implement opaque refresh-token rotation, reuse detection, and revocation
- [x] Wire and test `POST /api/auth/refresh`
- [x] Implement and test current-session logout service
- [x] Wire and test `POST /api/auth/logout`
- [x] Implement and test bearer authentication middleware
- [x] Implement and test `GET /api/auth/me`
- [x] Complete the Phase 4 checkpoint
- [x] Commit Phase 4

## Phase 5: households

- [x] Define and migrate the household and membership schema
- [x] Create households and owner memberships transactionally
- [x] List households for the authenticated user
- [x] Prove rollback behavior
- [x] Complete the Phase 5 checkpoint
- [x] Commit Phase 5

## Phase 6: invites and isolation

- [x] Define and migrate the household-invite schema
- [x] Implement owner-authorized invite creation
- [x] Implement transactional invite acceptance
- [x] Test expiry, single use, and cross-household isolation
- [x] Complete the Phase 6 checkpoint and commit

## Phase 7: online shopping slice

- [x] Define and migrate the shopping-item schema
- [x] Implement authenticated, household-authorized item addition
- [x] Enforce normalization and atomic duplicate-name reactivation
- [x] Verify the add-item HTTP flow against PostgreSQL
- [x] Implement and verify an explicit shopping-item status transition
- [x] Complete the Phase 7 checkpoint
- [x] Commit the Phase 7 work

## Phase 8: read-only Zero synchronization

- [x] Add the Zero schema and self-hosted `zero-cache`
- [x] Add JWT-authenticated named queries and the API query endpoint
- [x] Demonstrate synchronized reads in two browser contexts
- [x] Complete the Phase 8 checkpoint and commit

## Phase 9: optimistic mutation

- [x] Implement one authorized custom shopping mutator
- [x] Verify optimistic behavior, convergence, and forged-ID rejection
- [x] Complete the Phase 9 checkpoint
- [x] Commit the Phase 9 work

## Phase 10: connection-state UX

- [x] Display Zero connection state and gate writes appropriately
- [x] Preserve cached reads and unsaved form text while disconnected
- [x] Complete the Phase 10 checkpoint
- [x] Commit the Phase 10 work

## Phase 11: shopping and recipes

- [x] Complete shopping creation and status operations
- [x] Implement recipes, ordered recipe ingredients, and cooking logs
- [x] Test tenancy and basic conflict behavior
- [x] Complete and commit the Phase 11 checkpoint

Recipe-ingredients-to-shopping was deferred from this phase and now lives in
the backlog.

## Phase 12: household lifecycle and management

- [x] Define rules for renaming, ownership transfer, member removal, and leaving
- [x] Add a household switcher with an explicit current-household route or state
- [x] Build owner-only household settings and rename operations
- [x] List members and pending invitations without exposing private account fields
- [x] Implement owner-authorized invitation revocation through the API and web UI
- [x] Implement owner-authorized member removal through the API and web UI
- [x] Implement member-initiated leaving with owner protection
- [x] Implement transactional ownership transfer without allowing an ownerless household
- [x] Test role changes, last-owner protection, cross-household isolation, and active-household fallback
- [x] Complete the Phase 12 checkpoint
- [x] Commit the completed Phase 12 checkpoint

## Phase 13: configurable built-in modules

- [x] Define the shared code-owned module catalogue and stable keys for Shopping and Recipes
- [x] Add and migrate household module settings with explicit defaults
- [x] Backfill Shopping and Recipes as enabled for existing households
- [x] Initialize every new household from the shared module catalogue
- [x] Add owner-only operations to enable or disable a module for the whole household
- [x] Synchronize enabled-module settings so navigation updates for every member
- [x] Enforce enabled-module checks in current API commands, Zero queries, and Zero mutators; require the same checks when uploads and cross-module operations are introduced
- [x] Preserve module data while disabled and restore access when re-enabled
- [x] Test forged access, concurrent toggles, and household isolation; cross-module operations remain unavailable and must enforce both modules when introduced
- [x] Complete the Phase 13 checkpoint
- [x] Commit the completed Phase 13 checkpoint

## Phase 14: R2 images

- [x] Define and migrate pending/confirmed recipe-image metadata with optional cook-log ownership
- [x] Add confirmed image metadata to the Zero publication, generated schema, and authorized recipe queries
- [x] Configure the R2 client and validate its environment without exposing credentials to Vite
- [x] Implement authorized pending-image creation and short-lived presigned direct uploads
- [x] Confirm uploads by verifying R2 object existence, content type, and size
- [x] Implement authorized signed reads and deletion with object/metadata consistency
- [x] Build and verify the recipe-image web flow, including failure and pending states
- [x] Complete the Phase 14 checkpoint
- [x] Commit the completed Phase 14 checkpoint

## Phase 15: design-system definition

- [x] Audit the existing screens, interaction states, and repeated UI patterns
- [x] Define the product's visual principles and accessibility baseline
- [x] Define semantic tokens for color, typography, spacing, radii, shadows, and motion
- [x] Define responsive layout rules and breakpoints
- [x] Document shared token names and how each UI package maps them to its platform
- [x] Document Base UI for web and Expo UI for the future React Native library
- [x] Document component anatomy, variants, states, and usage guidance
- [x] Complete the Phase 15 checkpoint and commit

## Phase 16: Base UI web component library

- [x] Create the internal `@home-hub/ui-web` package for React DOM components
- [x] Install Base UI as the unstyled accessible behavioral foundation for `ui-web`
- [x] Implement web design tokens as CSS variables owned by `ui-web`
- [x] Configure Tailwind to consume the `ui-web` semantic CSS variables
- [x] Implement the first reusable primitives for buttons, fields, panels, alerts, and status indicators
- [x] Add a lightweight development gallery for visual and interaction-state review
- [x] Adopt the primitives in authentication, household selection, connection state, and Shopping
- [x] Add addressable login and signup routes behind a shared authentication layout
- [x] Protect the authenticated route tree and create Zero only for authenticated sessions
- [x] Keep the authenticated Zero client stable across navigation and expose it to TanStack Router loaders for query preloading
- [x] Move household fallback navigation into an index route and scope enabled-module redirects to their module routes
- [x] Refresh the in-memory access JWT through a deduplicated request when Zero enters `needs-auth`
- [x] Add the account menu and complete refresh-session logout from the web app
- [x] Add household creation to the selector and navigate into the new household
- [x] Add invite-token household joining to the selector and navigate after acceptance
- [x] Add owner invite creation with one-time token display and clipboard sharing
- [x] Verify keyboard navigation, visible focus, labels, error states, disabled states, and responsive layout
- [x] Reserve `@home-hub/ui-native`, built on Expo UI, for a future native implementation of the same documented design language
- [x] Complete the Phase 16 checkpoint and commit

## Phase 17: production readiness and hardening

- [x] Add readiness and graceful shutdown
- [x] Export stable database and transaction types from `@home-hub/database`
- [x] Extract focused API authorization helpers while preserving explicit lock modes
- [x] Group API dependencies by feature and separate infrastructure dependencies
- [x] Add structured API request logging and a central safe error handler
- [x] Add root application error and not-found boundaries
- [x] Reconcile the documentation with the implemented system and establish canonical sources
- [x] Verify a clean-checkout setup and production builds
- [x] Complete the Phase 17 checkpoint and commit

## Phase 18: deploy to an online VPS

- [x] Confirm the VPS, CPU architecture, operating system, domain, and public routing
- [x] Build the production images and Caddy/Docker Compose configuration
- [x] Configure production secrets, firewall rules, TLS, and private service networking
- [x] Configure automated encrypted PostgreSQL backups outside the VPS
- [x] Deploy the web application, API, `zero-cache`, PostgreSQL, and Caddy
- [x] Verify authentication, synchronization, R2 access, health checks, and restart behavior; document code rollback
- [x] Complete a production restore rehearsal and document routine operations
- [x] Configure loopback-only PostgreSQL access through an SSH tunnel for TablePlus
- [x] Complete the Phase 18 checkpoint and commit

## Phase 19: continuous integration after initial deployment

- [x] Add a CI workflow that starts from a clean, frozen dependency installation
- [x] Run formatting and linting checks
- [x] Run type-checking for every application and package
- [x] Run the complete test suite
- [x] Regenerate the Zero schema and fail if committed generated output differs
- [x] Verify migration files and Drizzle metadata are consistent with the declared database schema
- [x] Build the production web application
- [x] Make pushing to `main` trigger a redeploy and use `develop` as the default integration branch
- [x] Use focused pull requests from `develop` to `main` to trigger production deployments
- [x] Document how to investigate failures while keeping the equivalent local verification commands available
- [x] Rehearse the full migration history in CI and apply tested forward migrations automatically after a production backup
- [x] Validate the image-delivery Worker bundle in CI and deploy it before the VPS production release
- [x] Complete the Phase 19 checkpoint and commit

## Edit shopping item names

- [x] Define and validate an optimistic rename mutation
- [x] Enforce household, module, item, and normalized-name uniqueness boundaries
- [x] Add accessible editing controls for current and archived items
- [x] Verify normalization, authorization, duplicate rejection, and the interface build
- [x] Refine editing to use row-style inputs, debounced saves, and an error popover
- [x] Standardize application inputs on a Base UI-backed `ui-web` primitive
- [x] Complete the shopping-item editing checkpoint and commit

## Refine the shopping and application-shell interface

- [x] Make the top bar sticky and non-wrapping, with compact mobile branding, household trigger, and connection status
- [x] Refine menu triggers and make the household picker content-sized
- [x] Move enabled household modules into a menu beside the household picker
- [x] Present add-item, current, crossed, archive-toggle, and expanded archived rows as one shopping list
- [x] Keep archived items hidden until the archive row is toggled open
- [x] Verify focused responsive, keyboard, accessible-name, and interface-build behavior
- [x] Update the design-system documentation and complete the UI checkpoint

## Standardize web icons on Lucide

- [x] Adopt `lucide-react` through the shared `ui-web` package
- [x] Replace application, menu, select, and gallery icons with Lucide components
- [x] Verify there are no remaining one-off SVG icons and complete the icon checkpoint

## Simplify recipe ingredient amounts

- [x] Replace the separate optional quantity and unit fields with one optional amount field
- [x] Preserve existing ingredient measurements by joining quantity and unit during migration
- [x] Update the ingredient add row and list to use the single amount field
- [x] Verify normalization, optimistic insertion, authorization, migration SQL, and workspace checks
- [x] Update the system documentation and complete the ingredient-amount checkpoint

## Simplify recipe ingredient entry

- [x] Create ingredients from their required name only
- [x] Add a scoped optimistic mutation for optional amount and note updates
- [x] Add a Base UI-backed context menu editor to every ingredient row
- [x] Preserve immediate deletion and accessible drag-and-drop reordering
- [x] Verify validation, authorization, optimistic updates, UI primitives, and workspace checks
- [x] Update the design-system documentation and complete the ingredient-entry checkpoint

## Edit recipe ingredient names and cooking-log comments

- [x] Add separate, validated optimistic mutations for ingredient names and cooking-log comments
- [x] Enforce household, recipe, ingredient, and cooking-log ownership boundaries
- [x] Add debounced inline editors with blur saves, reversion, and error popovers
- [x] Give every directly editable recipe field a seamless appearance with no hover or focus restyling
- [x] Keep ingredient rows to one line and move immediate deletion into their context menu
- [x] Keep ingredient metadata editing, deletion, reordering, and image actions unchanged
- [x] Verify normalization, authorization, optimistic updates, and interface type safety
- [x] Update the design-system documentation and complete the inline-editing checkpoint

## Expose recipe ingredient actions inline

- [x] Replace the ingredient context menu with conditional amount, note, and delete icon actions
- [x] Reveal and focus empty amount and note editors without dismissing them during the initial debounce
- [x] Save amount and note independently, normalizing cleared values to `null`
- [x] Verify patch validation, authorization, nullable updates, types, tests, and formatting
- [x] Update the design-system documentation and complete the inline-actions checkpoint

## Progressively reveal recipe ingredient creation

- [x] Move ingredient creation below the existing ingredient list
- [x] Replace the persistent input with a muted Add ingredient trigger row
- [x] Reveal and focus an ingredient-name draft row when activated
- [x] Keep the trigger and draft inside the divided list with a disabled draft drag handle and compact hover target
- [x] Keep the Add ingredient trigger below an open draft and save valid drafts on debounce, blur, or Enter
- [x] Model creation as a stable UI-only ingredient row keyed by its eventual record ID
- [x] Keep repeated Add ingredient activation focused on the existing blank draft
- [x] Preserve name-input focus while an autosaved draft transitions to its saved row
- [x] Dismiss empty submissions without creating an ingredient record
- [x] Verify creation, empty-submission, type, test, and formatting behavior
- [x] Update the design-system documentation and complete the creation-row checkpoint

## Add module-specific documentation for Shopping and Recipes

- [x] Create `docs/recipes` and consolidate Recipes product, interface, data, synchronization, and image-security documentation
- [x] Replace extracted Recipes detail in cross-cutting documents with links to the module reference
- [x] Create `docs/shopping` and consolidate Shopping product, interface, data, and synchronization documentation
- [x] Replace extracted Shopping detail in cross-cutting documents with links to the module reference
- [x] Update the documentation index and complete the module-documentation checkpoint

## Replace the authenticated header with a sidebar

- [x] Build a persistent Linear-style desktop sidebar and give the selected module the remaining content area
- [x] Show Home Hub and synchronization state at the top and the current-user menu at the bottom
- [x] List every household as a default-open collapsible with its enabled modules and settings
- [x] Add icon-labelled Join household and Create household actions near the bottom
- [x] Use Base UI Drawer for a hidden mobile sidebar with button, edge-swipe opening, and swipe dismissal
- [x] Verify navigation, responsive layout, loading, empty, active, keyboard, and accessible-name behavior

## Improve the Recipes interface

- [x] Split the recipe library and recipe detail into `/recipes` and `/recipes/$recipeId` routes
- [x] Extend the recipe library query with ordered image metadata and preserve authorized signed-image reads
- [x] Build the responsive recipe-card library with one mobile column, three desktop columns, and a card-sized create action
- [x] Move title-only recipe creation into a focused dialog and navigate to the new detail page
- [x] Add a validated, household-authorized optimistic mutation for recipe title and description updates
- [x] Add borderless inline title and description editing with debounced saves, reversion, and error popovers
- [x] Build the top gallery with all recipe images, immediate general-recipe uploads, compact progress, and an image viewer
- [x] Build the responsive recipe-information layout with title and description beside the ingredient list
- [x] Add the Shopping-style ingredient row with required name, optional quantity and unit, and no notes
- [x] Redesign cooking history with a compact calendar-based add row, newest-first entries, comments, and linked image thumbnails
- [x] Keep recipe, ingredient, cooking-log, and image deletion or additional editing actions out of this pass
- [x] Verify loading, empty, optimistic, upload, failure, responsive, keyboard, and accessible-name behavior
- [x] Improve the look of the ingredients list (might require change of table schema)
- [x] Improve the look of the cook logs list (try to make each cook log fit in one row maybe)
- [x] Update the design-system documentation and complete the Recipes UI checkpoint

## Add recipe-detail organization and deletion

- [x] Define validated optimistic mutations for ingredient deletion and ingredient, image, and cooking-log reordering
- [x] Enforce household, recipe, ingredient, image, and cooking-log ownership boundaries
- [x] Delete ingredients immediately and optimistically
- [x] Reorder ingredients with accessible drag-and-drop
- [x] Reorder gallery pictures with accessible horizontal drag-and-drop, keeping the first picture as the recipe cover
- [x] Delete pictures through a compact confirmation popover and remove their stored objects
- [x] Delete cooking logs through a compact confirmation popover while preserving their pictures as general recipe pictures
- [x] Reuse expiring signed image URLs across route and component remounts without crossing sessions
- [x] Verify optimistic, authorization, failure, drag, keyboard, touch, cover-image, and storage-cleanup behavior
- [x] Update the system documentation and complete the recipe-operations checkpoint

## Add an image delivery pipeline

- [x] Define pre-generated thumbnail and viewer WebP variants; one-hour signed edge capabilities; fail-closed processing; deletion of all stored objects; and lazy repair for existing images, while retaining inaccessible originals in private R2
- [x] Implement the agreed image processing and delivery pipeline while retaining original uploads
- [x] Verify upload, processing, authorized display, original access, deletion, cleanup, and existing-image migration behavior
- [x] Complete the image delivery pipeline checkpoint and commit

## Replace Shopping with named Lists

- [x] Define orderable household Lists and per-list items, retaining the Shopping schema during transition
- [x] Write the initial backfill and temporary transactional Shopping-to-Lists bridge
- [x] Apply migrations locally
- [x] Add authorized Zero queries and mutations for Lists and list items
- [x] Replace Shopping navigation with the Lists library and list detail routes, preserving item UX and adding list ordering
- [x] Check the signed-in Lists flow in the app (confirmed in production)
- [x] Verify production cutover and retire old writers
- [x] Remove legacy application code and prepare the compatibility cleanup migration
- [x] Apply cleanup migration `0017` locally and deploy it to production
- [x] Complete the Lists concept checkpoint and commit

## Recent completed deliveries

These items are integrated into `develop`; this is implementation history, not
an instruction to replay migrations or proof of a particular live deployment.
Open review work remains in [Tasks](./tasks.md#work-in-review).

- [x] Open Home at the first household's first enabled module and support personal per-household sidebar module ordering, synced through Zero. Keep Settings last, explicit links and empty no-household pages unchanged, with cached offline landing and reset-on-rejoin preferences (`0060`).

- [x] Retire Contacts (`0064`): remove its UI, API and Zero sync, and delete module data. Leave unreferenced file bytes in private shared storage.

- [x] Replace legacy Logs with the now-retired Contacts module: profiles, pictures, repeatable details, dated multi-contact notes, archive/restore and guarded conflict-safe edits (#146, #153). This fulfils the former friend-list-with-timestamped-notes backlog item; no permanent importer is included.
- [x] Deliver household-shared [Flashcard decks](./lists/flashcards.md) inside Lists, with protected inline editing and manual practice, without stored progress or spaced repetition (#138).
- [x] Deliver shared [Calendar](./calendar/) items, people labels and pictures, then inclusive multi-day spans with shared edits/order/deletion and direct trash-button confirmation (#164). One record covers the range; no daily copies or recurrence.
- [x] Consolidate author-private training into canonical sessions, exercise occurrences and sets, preserving frozen historical conventions (#114, `0053`). See [Workouts](./workouts/).
- [x] Move household lifecycle/permissions and database-only attachment removal to Zero custom mutators (#147–#148); replace application statistics with a bounded, operator-only read-only [JSON export](./statistics.md) (#149).
- [x] Complete the isolated UI audit and merge its seven fixes (#155–#161): navigation after autosave, narrow checklists, upload/picker labels, readable contact conflicts, consumed invitation cleanup and sortable workout link semantics.

- [x] Deliver opt-in Habits with shared definitions, personal daily notes/completions, Me-first bounded recent queries and one expanded month. See [Habits](./habits/).
- [x] Add seven adjacent habit day boxes (#83) and optional private-source-safe workout-linked completion (#84, `0049`), retaining manual completion and frozen archived results.
- [x] Deliver standalone Workouts, a shared movement catalog, author-private performance/history, catalog deletion/ordering and exercise reference pictures. See [Workouts](./workouts/).
- [x] Move logging to independent exercise occurrences and per-row autosaved sets, retaining original dates, snapshots, measurements and the old set archive (`0046`, #70).
- [x] Add placement-specific Warm-up / Workout / Stretching roles with separately frozen historical role maps (`0047`–`0048`, #81).
- [x] Implement shared `media` assets, typed recipe/exercise attachments, compatible delivery capabilities and soft-detachment retention (`0043`–`0044`). The [foundation plan](./plans/shared-media.md) is complete; that phase deferred video, animation and reuse UI. Moodboards now add video in their own scoped path.
- [x] Add dedicated empty/create states for Lists and Recipes libraries.
- [x] Reuse cached signed image URLs and thumbnails, then crossfade to the viewer derivative instead of blanking the image. See [Recipes image storage](./recipes/#image-storage-and-security); this is not a guarantee against every possible image flash.
- [x] Implement guarded PWA updates (#59): idle activation, per-tab draft/log/upload protection and explicit update/recovery behavior.
- [x] Adopt official Zero 1.11.3, Node 26 and current workspace tooling without SDK patches, retaining PostgreSQL 17 and coordinated upgrade/release safeguards.
- [x] Retain failed text drafts with Retry/Discard and navigation/unload protection (#73), and sanitize database failures before Zero serialization (#74).
- [x] Share catalog gallery subscriptions and progressively disclose rows (#75); load the definition-only exercise picker only while open (#76); page private workout history with independent active/current-day pins (#77).
- [x] Explain invalid numeric set fields without clearing input (#78), move neutral editing/media helpers out of Recipes and retire the bulk archive writer (#79). See [Maintenance](./maintenance.md) for measured results and limits.

## Moodboards inside Lists

- [x] Add titled Moodboard lists alongside existing Checklists, with masonry images/video clips, bounded card mosaics, safe uploads/retry, signed versioned playback and accessible ordering. See [Moodboards](./lists/moodboards.md) for codec limits, retained assets and migration coordination. This is implementation history, not deployment approval.

## Documents module

- [x] Implement household document rows with direct one-file upload, inline autosave, colored reusable tags, search/filter/sort, safe PDF/image previews and downloads, atomic replacement and privately retained files. See [Documents](./documents/README.md) for limits, retention and migration coordination. Implementation history is not deployment approval.

## Manual Logs module

- [x] Implement opt-in household topics, colored categories and one shared multiline entry per calendar date, with inline creation, conflict-safe autosave, backfill/search/paged history and retained soft deletion. This module was subsequently replaced by the now-retired Contacts module. Implementation history is not deployment approval.

## Moodboard UI refinement

- [x] Share the Recipes image viewer with Moodboards, replace the upload CTA/helper copy with a small header `+`, remove media-count captions and constrain masonry/upload grid widths to prevent horizontal page scrolling. Preserve failed uploads, retry/discard, ordering and paused video previews.

## Smooth expanded image loading

- [x] Keep Recipes/Moodboard previews in one stable frame, wait for full-image decode and fade the larger image over an opaque fallback. Preserve last-good pixels on URL refresh/failure, reset on close/navigation and respect reduced motion.

## Repository readability

- [x] Sweep hand-written application, shared, test and tooling code for explicit control-flow braces, single-variable statements and whitespace between logical steps. Enforce braces/declarations in Biome and record readability conventions in `AGENTS.md`; preserve generated files, migrations and historical fixtures.

## List usability

- [x] Replace the list-type select with icon radio choices; fill moodboard desktop columns, preserve the shopping-history viewport on reactivation, and expand bounded checklist previews into taller cards with a final overflow ellipsis. Keep old query shapes and existing editing/upload protections.

## Moodboard reorder reconciliation

- [x] Keep masonry tiles under one stable React list parent to prevent sortable DOM moves and optimistic query updates from causing `removeChild` crashes. Reproduce the previous layout failure and add a CI browser regression with live reordering, rollback, cancellation, touch and responsive resizing.

## Misc

- [x] Preserve raw seamless-input drafts during debounced saves and normalize them only at editing boundaries
- [x] Add ordering to recipes (to order recipe list)
- [x] Add ordering to households in the sidebar
- [x] In any page of the app, we could display where we are (e.g. "Germoir 83 > Recipes > Carbonara" or "Germoir 83 > Lists > Shopping") something like that
- [x] Turn home hub web into a PWA
- [x] Publish safe member profiles through Zero to prevent interface flashing
- [x] Multiple household lists, after reconsidering the current product non-goal - UI inspired by Gkeep
