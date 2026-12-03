# Smart POS — modular monolith

Restaurant SaaS: POS, QR table ordering, self-ordering kiosk, kitchen display (KDS), order display (ODS), customer display, restaurant portal (at `/portal`) and super admin portal. Lite / Standard / Premium plans with add-ons.

This is the **modular monolith** version of [SmartPOS](https://github.com/JainulFirdavus/SmartPOS) (microservices). The features, URLs and screens are the same; the difference is how it runs:

| | Microservices (SmartPOS) | Modular monolith (this repo) |
|---|---|---|
| Processes | gateway + 6 services + web | **1 API server** + web |
| Databases | 6 (`rp_identity`, `rp_orders`, …) | **1** (`smartpos`) with one schema per module |
| Module to module | HTTP `/internal/*` with a shared key | plain function calls (`*.api.ts`) |
| Live updates | separate realtime service | socket.io on the API port |
| URLs | `/api/<service>/…` via the gateway | `/api/<module>/…` (unchanged) |

## Quick start

Needs Node 22+ and Postgres 16 (Homebrew Postgres works with no password).

```bash
npm install
```

```bash
npm run setup
```

```bash
npm run dev
```

- API server: http://localhost:8080 (Swagger UI at `/api/docs`, health at `/api/health`)
- Web app: http://localhost:3100
- Demo logins are in `.env` (`SEED_*`). `npm run reset` wipes the database and loads the demo again.

If ports 8080 / 3100 are taken, set `API_PORT` / `WEB_PORT` in `.env` and start the web app with the same values in the shell, e.g. `API_PORT=8180 WEB_PORT=3200 npm run dev:web`.

## Folder layout

```
apps/
  server/                  the API (one process)
    src/
      main.ts              start: database → API → socket.io → background jobs
      app.ts               Fastify app; mounts every module at /api/<module>
      database.ts          create database, schemas, run every module's migrations
      config/              env.ts (every setting), modules.ts (module + schema names)
      core/                shared building blocks — import from 'core'
        db/                pools per schema, migrations, SQL helpers
        http/              errors, validation, error handler, rate limits, docs, health
        auth/              token claims, sign/verify, route guards
        events/            event bus (Postgres outbox + LISTEN/NOTIFY), socket room names
        utils/             random tokens, slugs, dates
      modules/
        registry.ts        the list of modules (name, routes, db, migrations, body limit)
        identity/  billing/  catalog/  orders/  print/  realtime/
      platform/
        backup/            daily backups (whole platform + each restaurant), Google Drive copies, restore
  web/                     Next.js app (every portal)
    src/
      app/                 pages (route folders); each page keeps its own components/, *.types.ts, *.utils.ts
      components/          shared components; components/ui/ is the UI kit
      config/              api.ts (API and socket URLs), brand.ts, navigation.ts (restaurant portal + super menus)
      hooks/               useToken, useData, useAction
      services/
        api/               HTTP client, stored sessions, server-side fetch
        endpoints/         every API URL, one file per server module
        printing/          Bluetooth / USB / network / browser / desktop-app printing
        desktop.ts         bridge to the desktop app (window.smartpos)
        realtime.ts        socket.io hook
      modules/menu/        the guest QR menu (MenuLister UI), split into components
      lib/                 small helpers (format, order status, sound)
  desktop/                 Electron app for restaurant devices (POS, kiosk, kitchen, displays): direct printing,
                           cash drawer, kiosk lock, start with the computer, second-monitor customer display.
                           See apps/desktop/README.md
packages/
  shared/                  code used by both apps: plans & features, money & tax, ESC/POS receipts
scripts/                   setup, e2e test, socket test, OpenAPI generator, legacy data import
docs/openapi.json          API spec (npm run docs:api)
```

### Inside a server module

Every module follows the same shape, so it is easy to find things:

```
modules/orders/
  index.ts             Fastify plugin: registers the route files (mounted at /api/orders)
  orders.db.ts         the module's connection pool (schema "orders") and migrations folder
  orders.api.ts        functions other modules may call — the module's only public surface
  orders.schemas.ts    zod request schemas
  orders.types.ts      row and input types
  lib/                 business logic (checkout, numbering, order status, kitchen, …)
  routes/              small route files, one area each (bills, kitchen, invoices, …)
  reports/             report queries and exports
  migrations/          plain SQL, applied once in name order
```

Rules that keep modules apart:
- A module reads and writes only its own schema. Its SQL uses plain table names; the pool's `search_path` points at its schema.
- Another module is used only through its `*.api.ts` (for example `orders` calls `resolveLines()` from `catalog/catalog.api.ts`), never by importing its `lib/` or querying its tables. The one shared extra is `billing/plan-guard.ts`, the plan checks (`assertFeature`, `assertLimit`) every module uses.
- Cross-module notifications go through the event bus (`publish()` in `core/events`), which also feeds the live screens.

### Adding a module

1. Create `modules/<name>/` with `index.ts`, `<name>.db.ts` and `migrations/001_init.sql`.
2. Add the name to `config/modules.ts` and an entry to `modules/registry.ts`.
3. Start the server: the schema is created, migrations run, and routes appear at `/api/<name>/…`.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | API server and web app with reload |
| `npm run dev:server` / `npm run dev:web` | one of them |
| `npm run setup` / `npm run reset` | prepare the database and demo data / wipe and reload |
| `npm run typecheck` | shared package, scripts, server, web and desktop app |
| `npm run dev:desktop` | the desktop app (opens the screen chosen in its settings) |
| `npm run dist:desktop` | desktop installers (`.dmg` / `.exe`) into `apps/desktop/dist-installers` |
| `npm test` | unit tests (pricing, tax, rounding, ESC/POS, plans) |
| `npm run test:e2e` | QR order → POS → kitchen → payment → reports, plan gating (server must be running) |
| `npm run test:socket` | live updates reach the right screens exactly once (server must be running) |
| `npm run docs:api` | regenerate `docs/openapi.json` |
| `npm run db:import-legacy -- --yes` | copy data from the microservice databases into this one |

## Backups

Every day (03:00 by default, server clock) the server makes:
- a **whole-platform backup**: `pg_dump` of the database plus the uploaded images, one `.tar.gz`;
- a **backup of each restaurant**: only its rows (menu, tables, orders, invoices, customers, staff, devices, settings) and images, one `.json.gz`. Billing and plan records are not part of it.

They are kept in `DATA_DIR/backups` for 14 days and, once Google Drive is connected, copied to a "Smart POS backups" folder in that Drive.

- **Super admin → Backups**: schedule and days to keep, Connect Google Drive, back up now, download, restore the whole platform or any one restaurant.
- **Restaurant portal → Backups** (owner only): back up now, download, restore their own restaurant. Other restaurants are not touched.
- Every restore first saves a "Before a restore" backup, so it can be undone. A backup that is only in Google Drive is fetched from there when restored.
- Backup settings and the Drive sign-in are kept in `DATA_DIR/backups/settings.json` (not in the database), so a platform restore does not change them.

Google Drive needs an OAuth client once: Google Cloud Console → enable the Google Drive API → Credentials → OAuth client ID (Web application) with the redirect URI `<PUBLIC_WEB_URL>/api/backup/drive/callback`. Put `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` in `.env`, restart, then press **Connect Google Drive**. Smart POS asks only for `drive.file`, so it sees only the files it creates.

`pg_dump` / `pg_restore` must match the database version (16). The Docker image includes them; elsewhere set `PG_BIN` if they are not on `PATH`.

## Super admin sign-in code

Set `SUPER_ADMIN_OTP` in `.env` and restart the server:

| Value | Super admin sign-in |
|---|---|
| `off` (default) | password only |
| `email` | password, then a 6-digit code emailed to the super admin (uses `MAIL_*`; for Gmail use `smtp.gmail.com`, port 465, `MAIL_SECURE=true` and an App Password) |
| `sms` | password, then a 6-digit code by SMS (Twilio: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`) |

- Codes go to the super admin's own email / phone, or to `SUPER_ADMIN_OTP_EMAIL` / `SUPER_ADMIN_OTP_PHONE` when set.
- A code is valid for `SUPER_ADMIN_OTP_TTL_MINUTES` (default 5), allows 5 tries, and can be re-sent after 30 seconds. Only a hash of it is stored.
- If codes cannot be sent (mail or SMS not set up), super admins cannot sign in: set `SUPER_ADMIN_OTP=off`, restart, and fix the settings.
- Owners, managers and staff PIN sign-in are unchanged. For a local test without SMS, `SMS_PROVIDER=console` prints the code in the server log (refused in production).

## Moving from the microservice version

1. `npm run setup` here (creates the `smartpos` database).
2. `npm run db:import-legacy` shows what would be copied from `rp_identity`, `rp_billing`, `rp_catalog`, `rp_orders` and `rp_print`. The old databases are only read.
3. `npm run db:import-legacy -- --yes` copies every row (module tables here are emptied first) and moves the id counters on.
4. Copy the old `data/uploads` folder to this app's `DATA_DIR` for menu images.

## Deploying

`docker compose up --build` runs Postgres and one app container (API on 8080, web on 3100). Set real values for `JWT_SECRET`, `PUBLIC_WEB_URL`, `MAIL_*` and (for Drive backups) `GOOGLE_*` in `.env` first. Backups live on the `appdata` volume; the Google Drive copy is what protects you if that volume is lost.

To run more than one API instance behind a load balancer, socket.io needs sticky sessions (or a socket.io adapter) so every screen keeps getting live updates. The event bus already works across instances.
