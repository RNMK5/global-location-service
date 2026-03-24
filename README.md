# Global Location Service

A RESTful API service for resolving postal codes and querying hierarchical location data (countries, states, cities). Built with Node.js, Express, TypeScript, and MongoDB.

---

## Features

- Postal code lookup with automatic fallback to the [Zippopotam](https://api.zippopotam.us) external API
- Auto-save of resolved postal codes to MongoDB for future DB-first lookups
- Country / State / City dropdown APIs for building location pickers
- Input validation, centralized error handling, and rate limiting
- Full Jest + Supertest integration test suite

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 20 + TypeScript (strict) |
| Framework | Express 5 |
| Database | MongoDB via Mongoose 8 |
| HTTP Client | Axios (Zippopotam fallback) |
| Rate Limiting | express-rate-limit |
| Testing | Jest 30 + ts-jest + Supertest |

---

## Prerequisites

- Node.js >= 20
- MongoDB running locally on port `27017` (or a MongoDB Atlas URI)

---

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Copy environment file and fill in values
cp .env.example .env

# 3. Seed the database (optional — sample postal codes + location data)
npm run seed
npm run seed:locations
```

### `.env` variables

| Variable | Required | Description |
|---|---|---|
| `PORT` | Yes | Port the server listens on (default: `3000`) |
| `MONGO_URI` | Yes | MongoDB connection string |

---

## Running

```bash
# Development (ts-node, no compile step)
npm run dev

# Production (compile first, then run)
npm run build
npm start
```

---

## API Reference

All endpoints return JSON. Errors follow the shape:

```json
{ "success": false, "message": "..." }
```

### Health

#### `GET /health`

```json
{ "status": "ok" }
```

---

### Postal Code Lookup

#### `GET /api/v1/lookup`

Looks up location data for a postal code. Checks the local DB first; falls back to Zippopotam if not found and auto-saves the result.

**Rate limit:** 100 requests / 15 minutes per IP.

**Query parameters**

| Parameter | Required | Rules |
|---|---|---|
| `postal_code` | Yes | 3–10 alphanumeric characters |
| `country_code` | No | ISO 3166-1 alpha-2 (2 letters), defaults to `US` |

**200 — Success**

```json
{
  "success": true,
  "data": {
    "postal_code": "500001",
    "country_code": "IN",
    "state_name": "Telangana",
    "city_name": "Hyderabad"
  }
}
```

**400 — Validation error**

```json
{ "success": false, "message": "postal_code is required" }
```

**404 — Not found**

```json
{ "success": false, "message": "Postal code not found" }
```

---

### Countries

#### `GET /api/v1/countries`

Returns all country records.

```json
{
  "success": true,
  "count": 2,
  "data": [
    { "_id": "...", "name": "India", "code": "IN" },
    { "_id": "...", "name": "United States", "code": "US" }
  ]
}
```

---

### States

#### `GET /api/v1/states?country={code}`

Returns all states for the given country code.

**Query parameters**

| Parameter | Required | Rules |
|---|---|---|
| `country` | Yes | ISO 3166-1 alpha-2 (2 letters) |

**200 — Success**

```json
{
  "success": true,
  "count": 2,
  "data": [
    { "_id": "...", "name": "Telangana", "country_code": "IN" },
    { "_id": "...", "name": "Maharashtra", "country_code": "IN" }
  ]
}
```

**400 — Validation error**

```json
{ "success": false, "message": "country is required" }
```

---

### Cities

#### `GET /api/v1/cities?country={code}&state={name}`

Returns all cities for the given country and state.

**Query parameters**

| Parameter | Required | Rules |
|---|---|---|
| `country` | Yes | ISO 3166-1 alpha-2 (2 letters) |
| `state` | Yes | State name (case-insensitive) |

**200 — Success**

```json
{
  "success": true,
  "count": 2,
  "data": [
    { "_id": "...", "name": "Hyderabad", "state_name": "Telangana", "country_code": "IN" },
    { "_id": "...", "name": "Warangal",  "state_name": "Telangana", "country_code": "IN" }
  ]
}
```

**400 — Validation error**

```json
{ "success": false, "message": "state is required" }
```

---

## Testing

```bash
npm test
```

Runs 7 Jest + Supertest integration tests against a dedicated test database (`global_location_test`). MongoDB must be running locally.

```
PASS  tests/lookup.test.ts
  GET /api/v1/lookup
    A — DB hit
      ✓ returns 200 with correct data when record exists in DB
    B — Fallback hit (Zippopotam)
      ✓ fetches from external API when not in DB, saves and returns data
    C — Second request served from DB
      ✓ does not call the fallback API on a repeated request
    D — Invalid input
      ✓ returns 400 when postal_code is missing
      ✓ returns 400 when postal_code is too short (< 3 chars)
      ✓ returns 400 when country_code is not a 2-letter code
    E — Not found
      ✓ returns 404 when postal code is not found in DB or external API

Tests: 7 passed, 7 total
```

---

## Project Structure

```
.
├── server.ts                  # Entry point — loads env, connects DB, starts server
├── src/
│   ├── app.ts                 # Express setup — routes, middleware, rate limiter
│   ├── config/
│   │   ├── db.ts              # Mongoose connection
│   │   └── env.ts             # Environment variable validation
│   ├── controllers/
│   │   ├── lookupController.ts
│   │   └── locationController.ts
│   ├── middleware/
│   │   └── errorHandler.ts    # Centralized error handler
│   ├── models/
│   │   ├── PostalCode.ts
│   │   ├── Country.ts
│   │   ├── State.ts
│   │   └── City.ts
│   ├── routes/
│   │   ├── lookupRoutes.ts
│   │   └── locationRoutes.ts
│   ├── services/
│   │   ├── lookupService.ts   # DB-first + fallback logic
│   │   ├── fallbackService.ts # Zippopotam integration
│   │   └── locationService.ts # Country / state / city queries
│   └── utils/
│       ├── asyncHandler.ts    # Wraps async route handlers
│       ├── apiError.ts        # Custom ApiError class
│       └── validator.ts       # Input validation helpers
├── scripts/
│   ├── seedPostalCodes.ts     # Seeds sample postal codes
│   └── seedLocations.ts       # Seeds countries, states, cities
├── tests/
│   ├── setup.ts               # Sets test env vars
│   └── lookup.test.ts         # Integration tests
├── postman_collection.json    # Importable Postman collection
├── .env.example               # Environment variable template
├── tsconfig.json
└── package.json
```

---

## Postman Collection

Import `postman_collection.json` into Postman. Set the `baseUrl` collection variable to `http://localhost:3000` (default).

The collection contains 11 requests across 3 folders: **Health**, **Lookup**, and **Location**.
