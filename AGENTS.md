# AGENTS.md

Express 4 REST API (Babel ESM, plain JS, no TS) + Prisma 6 + MySQL. Monolith backend ("trums") with ~100 controllers. All routes are mounted under `/api` in `src/server.js` and follow the pattern `/<resource>-<action>` (e.g. `/catalogues-create`, `/catalogues-read/:uid?`).

## Commands

- `npm run dev` — nodemon + babel-node on `src/server.js` (uses `.env.development`)
- `npm run build` — babel-compiles `src/` → `dist/`; `npm start` runs `dist/server.js` as production
- `npm test` — jest + supertest; **requires a reachable MySQL `trums` DB** (see Testing)
- `npm run pull:dev` / `push:dev` — `prisma db pull` / `db push` against dev DB (`.env.*` loaded via dotenv-cli)
- No lint or typecheck scripts exist. There is no linter config; only `.prettierrc` (2 spaces, printWidth 120).
- `npm run seed` is **broken** (points at nonexistent `src/seed/`). Use `npm run seed:dev` which runs `prisma/seed.js`.

## Database / Prisma

- Database-first workflow: `prisma/schema.prisma` is generated from MySQL with `prisma db pull`. There are **no migration files**. To change the schema: edit the DB and run `pull:dev`, or edit `schema.prisma` + `push:dev`. A raw dump lives at `backup.sql`.
- Every table shares the same convention: string `unique_id` PK, `version` (bumped on each update), `created_by` (people.unique_id), and `created_at`/`updated_at` stored as **unix-seconds Int**, not Date.
- Model wrappers under `src/models/` export `ps.<table>` using the single Prisma client (`ps`) from `src/models/PrismaModel.js`.
- Pass `tx` through service and helper calls. For services that can start their own transaction, use `withTransaction(tx, callback, options)` from `PrismaModel.js`. It joins the current interactive transaction or opens one when needed. Model wrappers resolve the active transaction via AsyncLocalStorage. Await all database work before leaving the callback.

## Architecture

- Layer flow: **Controller** (`src/controllers`, express Router, `VerifyToken()` middleware) → **Service** (`src/services/<Entity>.js`, one class per entity with `get/getAll/upsert/delete`) → **Model**. Controllers run services inside `ps.$transaction(tx => ...)`.
- `src/config/TableConfig.js` maps each resource name to the Prisma model and its `includes` relations. The `VerifyToken` middleware (`src/libs/jwt.js`) derives the resource from the URL and uses this table for permission checks.
- Every write inserts a `logs` row via `HandleLog`; uploaded files go to disk under `public/files` (multer) plus a `files` row via `HelperInsertFiles`. New IDs come from `GenerateString()` (hex) / `GenerateUniqueCode` in `src/libs/HandleGenerate.js`.
- Responses go through `BaseResponse` (`src/libs/BaseRespon.js`) → `{ success, message, privilege, data, ...extra }`. Success messages use the literal `"berhasil"`.
- Auth: routes use `VerifyToken()`; `req.result_token` carries the logged-in user (fallback hardcoded people id `52c4608c2f126708211b9e0a60eaf050` in controllers). `body.flag === "form"` bypasses list-permission checks.

## Env

- `LoadEnv()` (`src/libs/LoadEnv.js`) loads `.env.production` only when `NODE_ENV === "production"`, otherwise `.env.development`, with `override: true`. Env files are gitignored; CI recreates `.env.development` from secrets. `dotenv -e` scripts only wrap Prisma CLI commands.
- Quirk: `.env.production` itself sets `NODE_ENV="development"`, so a production start will still log `NODE_ENV=development`.

## Testing

- `npx jest --runInBand --runTestsByPath tests/prisma-transactions.test.js` checks transaction routing with a mock client and does not require MySQL.

- `src/server.test.js` is an integration test that boots the real app (supertest) and **writes real rows to the dev MySQL DB** using fixed ids (`unique_id: "testing"`, `gid: 110391210`). It requires a running DB with the `people` seed data and does not clean up after itself. Most cases are commented out; a failed case aborts the run (`--runInBand`).
- After touching controllers/services, expect test impact only if the touched routes are covered.

## Deploy

- CI (`.github/workflows/ci-cd.yml`) deploys on push to `main`: builds, tars `dist/`, ships to server, restarts PM2 app `trums_be_9008`. The Docker image (`node:18`) runs `npm run push:prod` before `npm start`.
- Commit messages and code comments are informal and often Indonesian; keep code identifiers English.
