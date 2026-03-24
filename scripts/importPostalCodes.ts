/**
 * scripts/importPostalCodes.ts
 *
 * Imports GeoNames postal code data into MongoDB.
 *
 * Input file format (tab-separated, no header):
 *   col 0  country_code
 *   col 1  postal_code
 *   col 2  place_name  (city)
 *   col 3  admin1_name (state / province)
 *   ... remaining columns ignored
 *
 * Usage:
 *   npm run import:postal
 *   npm run import:postal -- --file data/allCountries.txt
 *   npm run import:postal -- --file data/allCountries.txt --batch 500
 */

import '../src/config/env';
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import mongoose from 'mongoose';
import PostalCode from '../src/models/PostalCode';

// ── CLI argument parsing ──────────────────────────────────────────────────────

function getArg(flag: string, fallback: string): string {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

const FILE_PATH  = path.resolve(getArg('--file',  'data/allCountries.txt'));
const BATCH_SIZE = parseInt(getArg('--batch', '1000'), 10);

// ── Validation helpers ────────────────────────────────────────────────────────

/** GeoNames postal codes are 1–10 chars with letters, digits, spaces or hyphens */
const POSTAL_RE = /^[A-Z0-9 -]{1,10}$/i;

interface PostalRecord {
  postal_code:  string;
  country_code: string;
  state_name:   string;
  city_name:    string;
}

function parseLine(line: string): PostalRecord | null {
  // Skip blank lines and comment lines
  if (!line.trim() || line.startsWith('#')) return null;

  const cols = line.split('\t');

  const country_code = cols[0]?.trim() ?? '';
  const postal_code  = cols[1]?.trim() ?? '';
  const city_name    = cols[2]?.trim() ?? '';
  const state_name   = cols[3]?.trim() ?? '';

  // Skip rows that are missing required fields
  if (!country_code || !postal_code || !city_name) return null;

  // Skip rows where country_code is not exactly 2 letters
  if (!/^[A-Za-z]{2}$/.test(country_code)) return null;

  // Skip rows where postal_code looks invalid
  if (!POSTAL_RE.test(postal_code)) return null;

  return {
    postal_code:  postal_code.toUpperCase(),
    country_code: country_code.toUpperCase(),
    state_name,
    city_name,
  };
}

// ── Batch upsert ──────────────────────────────────────────────────────────────

async function flushBatch(batch: PostalRecord[]): Promise<number> {
  if (batch.length === 0) return 0;

  const ops = batch.map(r => ({
    updateOne: {
      filter: { postal_code: r.postal_code, country_code: r.country_code },
      update: { $set: r },
      upsert: true,
    },
  }));

  const result = await PostalCode.bulkWrite(ops, { ordered: false });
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
  console.log(`Reading: ${FILE_PATH}`);
  console.log(`Batch size: ${BATCH_SIZE}`);
  console.log('─'.repeat(50));

  const rl = readline.createInterface({
    input: fs.createReadStream(FILE_PATH, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });

  let batch:     PostalRecord[] = [];
  let processed  = 0;   // lines read
  let skipped    = 0;   // invalid / missing-field rows
  let written    = 0;   // upserted + modified

  for await (const line of rl) {
    processed++;

    const record = parseLine(line);
    if (!record) {
      skipped++;
      continue;
    }

    batch.push(record);

    if (batch.length >= BATCH_SIZE) {
      const count = await flushBatch(batch);
      written += count;
      console.log(`  Flushed batch — processed: ${processed}, written so far: ${written}`);
      batch = [];
    }
  }

  // Flush remaining records
  if (batch.length > 0) {
    const count = await flushBatch(batch);
    written += count;
  }

  console.log('─'.repeat(50));
  console.log(`Lines processed : ${processed}`);
  console.log(`Rows skipped    : ${skipped}`);
  console.log(`Records written : ${written}`);

  await mongoose.disconnect();
  console.log('Done.');
}

run().catch(err => {
  console.error('Import failed:', err);
  process.exit(1);
});
