/**
 * scripts/runAll.ts
 *
 * Master import runner — executes all four import scripts in dependency order:
 *   1. importCountries   (no dependencies)
 *   2. importStates      (depends on countries)
 *   3. importCities      (depends on states)
 *   4. importPostalCodes (no dependencies)
 *
 * Each step runs in the same process, sharing one MongoDB connection.
 * All CLI flags from individual scripts are supported via forwarded args:
 *
 * Usage:
 *   npm run import:all
 *   npm run import:all -- --countries data/countryInfo.txt
 *                         --states    data/admin1CodesASCII.txt
 *                         --cities    data/cities15000.txt
 *                         --postal    data/allCountries.txt
 *                         --batch     1000
 *
 * Individual file overrides (only the changed ones need to be specified):
 *   npm run import:all -- --postal data/allCountries.txt
 */

import '../src/config/env';
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import mongoose from 'mongoose';
import Country from '../src/models/Country';
import State   from '../src/models/State';
import City    from '../src/models/City';
import PostalCode from '../src/models/PostalCode';

// ── CLI argument parsing ──────────────────────────────────────────────────────

function getArg(flag: string, fallback: string): string {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

const COUNTRIES_FILE = path.resolve(getArg('--countries', 'data/countryInfo.txt'));
const STATES_FILE    = path.resolve(getArg('--states',    'data/admin1CodesASCII.txt'));
const CITIES_FILE    = path.resolve(getArg('--cities',    'data/cities15000.txt'));
const POSTAL_FILE    = path.resolve(getArg('--postal',    'data/allCountries.txt'));
const BATCH_SIZE     = parseInt(getArg('--batch', '1000'), 10);

// ── Shared helpers ────────────────────────────────────────────────────────────

function requireFile(p: string): void {
  if (!fs.existsSync(p)) {
    throw new Error(`File not found: ${p}`);
  }
}

function makeRl(filePath: string): readline.Interface {
  return readline.createInterface({
    input: fs.createReadStream(filePath, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });
}

function header(title: string): void {
  console.log('\n' + '═'.repeat(50));
  console.log(`  ${title}`);
  console.log('═'.repeat(50));
}

function summary(processed: number, written: number, skipped: number): void {
  console.log(`  Records processed : ${processed}`);
  console.log(`  Rows skipped      : ${skipped}`);
  console.log(`  Records written   : ${written}`);
}

// ── Step 1: Countries ─────────────────────────────────────────────────────────

async function importCountries(): Promise<void> {
  header('Step 1 — Countries');
  requireFile(COUNTRIES_FILE);
  console.log(`  File: ${COUNTRIES_FILE}`);

  const rl = makeRl(COUNTRIES_FILE);
  let batch: { code: string; name: string }[] = [];
  let processed = 0, skipped = 0, written = 0;

  for await (const line of rl) {
    if (!line.trim() || line.startsWith('#')) { skipped++; continue; }
    const cols = line.split('\t');
    const code = cols[0]?.trim() ?? '';
    const name = cols[4]?.trim() ?? '';
    if (!/^[A-Za-z]{2}$/.test(code) || !name) { skipped++; continue; }
    processed++;
    batch.push({ code: code.toUpperCase(), name });
    if (batch.length >= BATCH_SIZE) {
      const r = await Country.bulkWrite(
        batch.map(b => ({ updateOne: { filter: { code: b.code }, update: { $set: b }, upsert: true } })),
        { ordered: false },
      );
      written += r.upsertedCount + r.modifiedCount;
      batch = [];
    }
  }
  if (batch.length > 0) {
    const r = await Country.bulkWrite(
      batch.map(b => ({ updateOne: { filter: { code: b.code }, update: { $set: b }, upsert: true } })),
      { ordered: false },
    );
    written += r.upsertedCount + r.modifiedCount;
  }
  summary(processed, written, skipped);
}

// ── Step 2: States ────────────────────────────────────────────────────────────

async function importStates(): Promise<void> {
  header('Step 2 — States');
  requireFile(STATES_FILE);
  console.log(`  File: ${STATES_FILE}`);

  const countries = await Country.find({}, 'code').lean();
  const countryMap = new Map(countries.map((c: { code: string }) => [c.code.toUpperCase(), true as boolean]));
  console.log(`  Countries in DB: ${countryMap.size}`);

  const rl = makeRl(STATES_FILE);
  let batch: { name: string; country_code: string; state_code: string }[] = [];
  let processed = 0, skippedInvalid = 0, skippedCountry = 0, written = 0;

  for await (const line of rl) {
    if (!line.trim() || line.startsWith('#')) continue;
    const cols     = line.split('\t');
    const code     = cols[0]?.trim() ?? '';
    const name     = cols[1]?.trim() ?? '';
    const dotIdx   = code.indexOf('.');
    if (dotIdx < 1 || !name) { skippedInvalid++; continue; }
    const country_code = code.slice(0, dotIdx).toUpperCase();
    const state_code   = code.slice(dotIdx + 1);
    if (!/^[A-Za-z]{2}$/.test(country_code) || !state_code) { skippedInvalid++; continue; }
    if (!countryMap.has(country_code)) { skippedCountry++; continue; }
    processed++;
    batch.push({ name, country_code, state_code });
    if (batch.length >= BATCH_SIZE) {
      const r = await State.bulkWrite(
        batch.map(b => ({ updateOne: { filter: { country_code: b.country_code, state_code: b.state_code }, update: { $set: b }, upsert: true } })),
        { ordered: false },
      );
      written += r.upsertedCount + r.modifiedCount;
      batch = [];
    }
  }
  if (batch.length > 0) {
    const r = await State.bulkWrite(
      batch.map(b => ({ updateOne: { filter: { country_code: b.country_code, state_code: b.state_code }, update: { $set: b }, upsert: true } })),
      { ordered: false },
    );
    written += r.upsertedCount + r.modifiedCount;
  }
  summary(processed, written, skippedInvalid + skippedCountry);
  console.log(`    ↳ invalid format: ${skippedInvalid}  |  country not found: ${skippedCountry}`);
}

// ── Step 3: Cities ────────────────────────────────────────────────────────────

async function importCities(): Promise<void> {
  header('Step 3 — Cities');
  requireFile(CITIES_FILE);
  console.log(`  File: ${CITIES_FILE}`);

  const states = await State.find({}, 'name country_code state_code').lean();
  const stateMap = new Map<string, string>(
    states
      .filter((s: { state_code?: string }) => s.state_code)
      .map((s: { name: string; country_code: string; state_code?: string }) =>
        [`${s.country_code.toUpperCase()}.${s.state_code}`, s.name]),
  );
  console.log(`  States in DB: ${stateMap.size}`);

  const rl = makeRl(CITIES_FILE);
  let batch: { name: string; state_name: string; country_code: string }[] = [];
  let processed = 0, skippedInvalid = 0, skippedState = 0, written = 0;

  for await (const line of rl) {
    if (!line.trim() || line.startsWith('#')) continue;
    const cols         = line.split('\t');
    if (cols.length < 11) { skippedInvalid++; continue; }
    const name         = cols[1]?.trim() ?? '';
    const country_code = cols[8]?.trim().toUpperCase() ?? '';
    const admin1_code  = cols[10]?.trim() ?? '';
    if (!name || !country_code || !admin1_code) { skippedInvalid++; continue; }
    if (!/^[A-Za-z]{2}$/.test(country_code))   { skippedInvalid++; continue; }
    const state_name = stateMap.get(`${country_code}.${admin1_code}`);
    if (!state_name) { skippedState++; continue; }
    processed++;
    batch.push({ name, state_name, country_code });
    if (batch.length >= BATCH_SIZE) {
      const r = await City.bulkWrite(
        batch.map(b => ({ updateOne: { filter: { name: b.name, state_name: b.state_name, country_code: b.country_code }, update: { $set: b }, upsert: true } })),
        { ordered: false },
      );
      written += r.upsertedCount + r.modifiedCount;
      batch = [];
    }
  }
  if (batch.length > 0) {
    const r = await City.bulkWrite(
      batch.map(b => ({ updateOne: { filter: { name: b.name, state_name: b.state_name, country_code: b.country_code }, update: { $set: b }, upsert: true } })),
      { ordered: false },
    );
    written += r.upsertedCount + r.modifiedCount;
  }
  summary(processed, written, skippedInvalid + skippedState);
  console.log(`    ↳ invalid format: ${skippedInvalid}  |  state not found: ${skippedState}`);
}

// ── Step 4: Postal Codes ──────────────────────────────────────────────────────

async function importPostalCodes(): Promise<void> {
  header('Step 4 — Postal Codes');
  requireFile(POSTAL_FILE);
  console.log(`  File: ${POSTAL_FILE}`);

  const POSTAL_RE = /^[A-Z0-9 -]{1,10}$/i;
  const rl = makeRl(POSTAL_FILE);
  let batch: { postal_code: string; country_code: string; city_name: string; state_name: string }[] = [];
  let processed = 0, skipped = 0, written = 0;

  for await (const line of rl) {
    if (!line.trim() || line.startsWith('#')) continue;
    const cols = line.split('\t');
    const country_code = cols[0]?.trim() ?? '';
    const postal_code  = cols[1]?.trim() ?? '';
    const city_name    = cols[2]?.trim() ?? '';
    const state_name   = cols[3]?.trim() ?? '';
    if (!country_code || !postal_code || !city_name) { skipped++; continue; }
    if (!/^[A-Za-z]{2}$/.test(country_code))         { skipped++; continue; }
    if (!POSTAL_RE.test(postal_code))                 { skipped++; continue; }
    processed++;
    batch.push({ postal_code: postal_code.toUpperCase(), country_code: country_code.toUpperCase(), city_name, state_name });
    if (batch.length >= BATCH_SIZE) {
      const r = await PostalCode.bulkWrite(
        batch.map(b => ({ updateOne: { filter: { postal_code: b.postal_code, country_code: b.country_code }, update: { $set: b }, upsert: true } })),
        { ordered: false },
      );
      written += r.upsertedCount + r.modifiedCount;
      batch = [];
    }
  }
  if (batch.length > 0) {
    const r = await PostalCode.bulkWrite(
      batch.map(b => ({ updateOne: { filter: { postal_code: b.postal_code, country_code: b.country_code }, update: { $set: b }, upsert: true } })),
      { ordered: false },
    );
    written += r.upsertedCount + r.modifiedCount;
  }
  summary(processed, written, skipped);
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function run(): Promise<void> {
  const MONGO_URI = process.env.MONGO_URI as string;
  await mongoose.connect(MONGO_URI);
  console.log('MongoDB connected');
  console.log(`Batch size: ${BATCH_SIZE}`);

  const start = Date.now();

  await importCountries();
  await importStates();
  await importCities();
  await importPostalCodes();

  const elapsed = ((Date.now() - start) / 1000).toFixed(1);
  console.log('\n' + '═'.repeat(50));
  console.log(`  All imports complete in ${elapsed}s`);
  console.log('═'.repeat(50));

  await mongoose.disconnect();
  console.log('Done.');
}

run().catch(err => {
  console.error('Import failed:', err);
  process.exit(1);
});
