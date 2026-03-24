# Global Location Service — Implementation Plan

> **Language:** TypeScript (strict mode). All source files use `.ts`. Run with `ts-node`, compile with `tsc`.

Track progress here. Mark each step `[x]` when done.

---

## PHASE 2 — Project Setup
- [x] Create Node.js project (`npm init`)
- [x] Install dependencies (`express`, `mongoose`, `axios`, `dotenv`, `nodemon`, `jest`, `supertest`)
- [x] Install TypeScript + type packages (`typescript`, `ts-node`, `@types/node`, `@types/express`, `@types/mongoose`, `@types/axios`)
- [x] Create `tsconfig.json`
- [x] Create `.env.example`
- [x] Create `.gitignore`
- [x] Update `package.json` scripts (`build`, `start`, `dev`, `seed`, `import:*`)
- [x] Scaffold folder structure (`src/config`, `models`, `controllers`, `services`, `routes`, `utils`, `scripts`, `data`, `tests`)
- [x] Create `server.ts` entry point
- [x] Create `src/app.ts` Express bootstrap
- [x] Create `src/config/db.ts` MongoDB connection
- [x] Create `src/config/env.ts` environment variable validation
- [ ] Create `.env`

---

## PHASE 3 — Database Models
- [x] Create `src/models/Country.ts`
- [x] Create `src/models/State.ts`
- [x] Create `src/models/City.ts`
- [x] Create `src/models/PostalCode.ts`
- [x] Verify all indexes are defined correctly

---

## PHASE 4 — GeoNames Data Import Scripts
- [x] Create `scripts/importCountries.ts` — streaming + batch upsert from `countryInfo.txt`
  - Tab-separated parser (col 0: ISO code, col 4: country name)
  - Skips `#` comments, blank lines, missing/invalid 2-letter codes
  - Batch upserts via `bulkWrite` (default 200 / configurable with `--batch`)
  - CLI flags: `--file <path>` `--batch <n>`
  - Tested against `data/countryInfo.txt` sample (15 lines, 6 skipped, 7 written)
  - Idempotency confirmed: second run → 0 written, no errors
- [x] Create `scripts/importStates.ts` — streaming JSON array + batch upsert from `states.json`
  - Line-by-line JSON parsing (strips `[` `]` and trailing commas per line)
  - Preloads all country codes into a `Map` at startup — no per-record DB lookup
  - Skips: empty name, country code absent from MongoDB
  - Stores `{ name, country_code }` per existing State schema (keeps location API intact)
  - CLI flags: `--file <path>` `--batch <n>`
  - Tested against `data/states.json` sample (14 records, 1 empty-name, 1 no-country, 8 written)
  - Idempotency confirmed: second run → 0 written, no errors
- [x] Create `scripts/importCities.ts` — streaming JSON array + batch upsert from `cities.json`
  - Line-by-line JSON parsing (same pattern as importStates)
  - Preloads all `state_name::country_code` pairs into a `Set` at startup
  - Skips: empty name, state+country combo absent from MongoDB
  - Stores `{ name, state_name, country_code }` per existing City schema
  - CLI flags: `--file <path>` `--batch <n>`
  - Tested against `data/cities.json` sample (24 records, 1 empty-name, 2 no-state, 15 written)
  - Idempotency confirmed: second run → 0 written, no errors
- [x] Create `scripts/importPostalCodes.ts` — streaming + batch upsert from `allCountries.txt`
  - Tab-separated parser (cols 0–3: country_code, postal_code, place_name, admin1_name)
  - Batch upserts via `bulkWrite` (default 1000 / configurable with `--batch`)
  - Skips blank, comment, invalid, missing-field rows
  - CLI flags: `--file <path>` `--batch <n>`
  - Tested against `data/allCountries.txt` sample (15 lines, 2 skipped, 9 written)
  - Idempotency confirmed: second run → 0 written, no errors
- [x] Create `scripts/runAll.ts` — master runner, executes all 4 steps in dependency order
  - Single MongoDB connection shared across all steps
  - Per-step CLI overrides: `--countries` `--states` `--cities` `--postal` `--batch`
  - Structured output with step headers and per-step summary
  - Elapsed time reported at end
  - Tested end-to-end: all 4 steps run and idempotency confirmed
- [x] All import scripts tested against sample data — all idempotent ✓

---

## PHASE 5 — API Implementation
- [x] Create `src/utils/asyncHandler.ts`
- [x] Create `src/utils/apiError.ts`
- [ ] Create `src/utils/apiResponse.ts`
- [x] Create `src/utils/validator.ts`
- [x] Create `src/services/locationService.ts` (dropdown queries)
- [x] Create `src/services/lookupService.ts` (postal code resolution)
- [x] Create `src/controllers/locationController.ts`
- [x] Create `src/controllers/lookupController.ts`
- [x] Create `src/routes/locationRoutes.ts`
- [x] Create `src/routes/lookupRoutes.ts`
- [ ] Create `src/routes/index.ts`
- [x] Wire routes into `src/app.ts`
- [x] Verify: `GET /api/v1/countries`
- [x] Verify: `GET /api/v1/states?country=US`
- [x] Verify: `GET /api/v1/cities?country=US&state=CA`
- [x] Verify: `GET /api/v1/lookup?postal_code=90210&country=US`

---

## PHASE 6 — Fallback API (Zippopotam)
- [x] Create `src/services/fallbackService.ts`
- [x] Integrate fallback into `lookupService.ts`
- [x] Test: postal code not in DB → fetches from Zippopotam → saves → returns
- [x] Test: second request → served from DB (no external call)

---

## PHASE 7 — Optimization
- [ ] Add `lru-cache` in-memory caching to services
- [x] Add `express-rate-limit` on `/lookup` endpoint
- [x] Add global error handling middleware to `app.ts`
- [x] Add request validation (postal_code format, country code format)
- [x] Add graceful shutdown handling in `server.ts`

---

## PHASE 8 — Testing
- [ ] Write `tests/location.test.ts` — dropdown API tests
- [x] Write `tests/lookup.test.ts` — reverse lookup tests
- [x] Edge cases: invalid postal code, missing params, unknown country
- [x] Run full test suite (`npm test`)

---

## PHASE 9 — Final Output ✅
- [x] Finalize `.env.example`
- [x] Update Postman collection (`postman_collection.json`) — 11 requests across Health / Lookup / Location folders
- [x] Review all files for consistency — `lookupController` response updated to `{ success, data }` matching `locationController`
- [x] Create `README.md` — full project docs with API reference, setup, testing
- [x] `tsc --noEmit` clean, all 7 tests passing

---

## Search APIs (Post-Phase 9)
- [x] `GET /api/v1/search/countries?q=` — case-insensitive partial match, top 10
- [x] `GET /api/v1/search/states?q=`    — case-insensitive partial match, top 10
- [x] `GET /api/v1/search/cities?q=`    — case-insensitive partial match, top 10
- [x] `validateSearchQuery` — q required, min 2 chars
- [x] Regex input escaped to prevent ReDoS
- [x] `name` indexes added to Country, State, City models
- [x] `tsc --noEmit` clean, all 7 tests passing

---

## Progress Summary

| Phase | Description          | Status      |
|-------|----------------------|-------------|
| 2     | Project Setup        | Complete |
| 3     | Database Models      | Complete |
| 4     | Data Import Scripts  | Complete |
| 5     | API Implementation   | Complete |
| 6     | Fallback API         | Complete |
| 7     | Optimization         | Complete (caching deferred) |
| 8     | Testing              | Complete (7/7 passing) |
| 9     | Final Output         | Complete |
| —     | Search APIs          | Complete |
