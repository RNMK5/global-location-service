/**
 * scripts/importCities.ts
 *
 * Imports cities from a GeoNames cities15000.txt file into MongoDB.
 *
 * Input file format (tab-separated, 19 columns, no header):
 *   col  0: geonameid          (ignored)
 *   col  1: name               <- city name
 *   col  2: asciiname          (ignored)
 *   col  3: alternatenames     (ignored)
 *   col  4: latitude           (ignored)
 *   col  5: longitude          (ignored)
 *   col  6: feature class      (ignored)
 *   col  7: feature code       (ignored)
 *   col  8: country code       <- 2-letter ISO country code
 *   col  9: cc2                (ignored)
 *   col 10: admin1 code        <- GeoNames admin1 code (e.g. 36, CA, ENG)
 *   col 11-18: admin2-4, pop, elev, dem, tz, date  (ignored)
 *
 * State lookup:
 *   States are preloaded from MongoDB into a Map<"CC.ADMIN1_CODE" → state_name>.
 *   For each city, the key is built as: country_code + "." + admin1_code.
 *   Cities whose key is not found in the map are skipped.
 *
 * Usage:
 *   npm run import:cities
 *   npm run import:cities -- --file data/cities15000.txt
 *   npm run import:cities -- --file data/cities15000.txt --batch 1000
 */

import '../src/config/env';
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import mongoose from 'mongoose';
import State from '../src/models/State';
import City from '../src/models/City';

// ── CLI argument parsing ──────────────────────────────────────────────────────

function getArg(flag: string, fallback: string): string {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

const FILE_PATH  = path.resolve(getArg('--file',  'data/cities15000.txt'));
const BATCH_SIZE = parseInt(getArg('--batch', '1000'), 10);

// ── Types ─────────────────────────────────────────────────────────────────────

interface ParsedCity {
  name:         string;
  country_code: string;
  admin1_code:  string;
}

interface CityRecord {
  name:         string;
  state_name:   string;
  country_code: string;
}

// ── Parsing ───────────────────────────────────────────────────────────────────

/**
 * Parse a single line from cities15000.txt (tab-separated, 19 columns).
 * Returns null for blank lines, comments, or lines with insufficient columns.
 */
function parseLine(line: string): ParsedCity | null {
  if (!line.trim() || line.startsWith('#')) return null;

  const cols        = line.split('\t');
  if (cols.length < 11) return null;

  const name         = cols[1]?.trim() ?? '';
  const country_code = cols[8]?.trim().toUpperCase() ?? '';
  const admin1_code  = cols[10]?.trim() ?? '';

  if (!name || !country_code || !admin1_code) return null;
  if (!/^[A-Za-z]{2}$/.test(country_code)) return null;

  return { name, country_code, admin1_code };
}

// ── Batch upsert ──────────────────────────────────────────────────────────────

async function flushBatch(batch: CityRecord[]): Promise<number> {
  if (batch.length === 0) return 0;

  const ops = batch.map(r => ({
    updateOne: {
      filter: { name: r.name, state_name: r.state_name, country_code: r.country_code },
      update: { $set: r },
      upsert: true,
    },
  }));

  const result = await City.bulkWrite(ops, { ordered: false });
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

  // Preload all states into a Map: "CC.ADMIN1_CODE" → state_name.
  // This allows O(1) lookups when mapping cities to their parent state.
  const states = await State.find({}, 'name country_code state_code').lean();
  const stateMap = new Map<string, string>(
    states
      .filter(s => s.state_code)
      .map(s => [`${s.country_code.toUpperCase()}.${s.state_code}`, s.name]),
  );
  console.log(`States loaded: ${stateMap.size}`);

  console.log(`Reading: ${FILE_PATH}`);
  console.log(`Batch size: ${BATCH_SIZE}`);
  console.log('─'.repeat(50));

  const rl = readline.createInterface({
    input: fs.createReadStream(FILE_PATH, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });

  let batch:       CityRecord[] = [];
  let processed    = 0;
  let skippedName  = 0;   // empty name or invalid country
  let skippedState = 0;   // admin1_code not mapped to a state in DB
  let written      = 0;

  for await (const line of rl) {
    const parsed = parseLine(line);
    if (!parsed) continue;   // blank / comment / insufficient columns

    processed++;

    const { name, country_code, admin1_code } = parsed;

    const mapKey   = `${country_code}.${admin1_code}`;
    const state_name = stateMap.get(mapKey);
    if (!state_name) {
      skippedState++;
      continue;
    }

    batch.push({ name, state_name, country_code });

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
  console.log(`Records processed         : ${processed}`);
  console.log(`Skipped (invalid/no code) : ${skippedName}`);
  console.log(`Skipped (state not found) : ${skippedState}`);
  console.log(`Records written           : ${written}`);

  await mongoose.disconnect();
  console.log('Done.');
}

run().catch(err => {
  console.error('Import failed:', err);
  process.exit(1);
});
