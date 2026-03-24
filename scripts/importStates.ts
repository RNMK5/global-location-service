/**
 * scripts/importStates.ts
 *
 * Imports states from a GeoNames admin1CodesASCII.txt file into MongoDB.
 *
 * Input file format (tab-separated, no header):
 *   col 0: code  — format CC.ADMIN1_CODE  (e.g. IN.36, US.CA, GB.ENG)
 *   col 1: name  — English name           (e.g. Telangana, California)
 *   col 2: name_ascii                     (ignored)
 *   col 3: geonameid                      (ignored)
 *
 * The country code (before the first dot) is validated against MongoDB.
 * The admin1 code (after the first dot) is stored as state_code for use
 * by importCities.ts when mapping cities to states.
 *
 * Usage:
 *   npm run import:states
 *   npm run import:states -- --file data/admin1CodesASCII.txt
 *   npm run import:states -- --file data/admin1CodesASCII.txt --batch 500
 */

import '../src/config/env';
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import mongoose from 'mongoose';
import Country from '../src/models/Country';
import State from '../src/models/State';

// ── CLI argument parsing ──────────────────────────────────────────────────────

function getArg(flag: string, fallback: string): string {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

const FILE_PATH  = path.resolve(getArg('--file',  'data/admin1CodesASCII.txt'));
const BATCH_SIZE = parseInt(getArg('--batch', '500'), 10);

// ── Types ─────────────────────────────────────────────────────────────────────

interface StateRecord {
  name:         string;
  country_code: string;
  state_code:   string;
}

// ── Parsing ───────────────────────────────────────────────────────────────────

/**
 * Parse a single line from admin1CodesASCII.txt.
 * Returns null for blank lines, comments, or invalid data.
 *
 * col 0: CC.ADMIN1_CODE  (e.g. IN.36, US.CA)
 * col 1: name
 */
function parseLine(
  line: string,
  countryMap: Map<string, boolean>,
): StateRecord | null {
  if (!line.trim() || line.startsWith('#')) return null;

  const cols       = line.split('\t');
  const code       = cols[0]?.trim() ?? '';
  const name       = cols[1]?.trim() ?? '';

  if (!code || !name) return null;

  const dotIdx = code.indexOf('.');
  if (dotIdx < 1) return null;

  const country_code = code.slice(0, dotIdx).toUpperCase();
  const state_code   = code.slice(dotIdx + 1);

  if (!/^[A-Za-z]{2}$/.test(country_code)) return null;
  if (!state_code) return null;
  if (!countryMap.has(country_code)) return null;

  return { name, country_code, state_code };
}

// ── Batch upsert ──────────────────────────────────────────────────────────────

async function flushBatch(batch: StateRecord[]): Promise<number> {
  if (batch.length === 0) return 0;

  const ops = batch.map(r => ({
    updateOne: {
      filter: { country_code: r.country_code, state_code: r.state_code },
      update: { $set: r },
      upsert: true,
    },
  }));

  const result = await State.bulkWrite(ops, { ordered: false });
  return result.upsertedCount + result.modifiedCount;
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function run(): Promise<void> {
  if (!fs.existsSync(FILE_PATH)) {
    console.error(`File not found: ${FILE_PATH}`);
    process.exit(1);
  }

  const MONGO_URI = process.env.MONGO_URI as string;
  await mongoose.connect(MONGO_URI);
  console.log('MongoDB connected');

  // Preload all country codes into memory — avoids a DB hit per state record
  const countries = await Country.find({}, 'code').lean();
  const countryMap = new Map(countries.map(c => [c.code.toUpperCase(), true as boolean]));
  console.log(`Countries loaded: ${countryMap.size}`);

  console.log(`Reading: ${FILE_PATH}`);
  console.log(`Batch size: ${BATCH_SIZE}`);
  console.log('─'.repeat(50));

  const rl = readline.createInterface({
    input: fs.createReadStream(FILE_PATH, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });

  let batch:    StateRecord[] = [];
  let processed  = 0;   // lines read
  let skipped    = 0;   // parse failures + country-not-found + empty name
  let noCountry  = 0;   // specifically: country code not in MongoDB
  let written    = 0;   // upserted + modified

  for await (const line of rl) {
    const record = parseLine(line, countryMap);
    if (!record) {
      // Blank / comment / invalid format — skip without counting
      if (line.trim() && !line.startsWith('#')) {
        skipped++;
        if (!line.split('\t')[0]?.includes('.')) noCountry++;
      }
      continue;
    }
    processed++;

    batch.push(record);

    if (batch.length >= BATCH_SIZE) {
      const count = await flushBatch(batch);
      written += count;
      console.log(`  Flushed batch — processed: ${processed}, written so far: ${written}`);
      batch = [];
    }
  }

  // Flush remaining
  if (batch.length > 0) {
    const count = await flushBatch(batch);
    written += count;
  }

  console.log('─'.repeat(50));
  console.log(`Records processed      : ${processed}`);
  console.log(`Skipped (invalid fmt)  : ${skipped - noCountry}`);
  console.log(`Skipped (no country)   : ${noCountry}`);
  console.log(`Records written        : ${written}`);

  await mongoose.disconnect();
  console.log('Done.');
}

run().catch(err => {
  console.error('Import failed:', err);
  process.exit(1);
});
