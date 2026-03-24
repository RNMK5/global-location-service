/**
 * scripts/importCountries.ts
 *
 * Imports GeoNames country data into MongoDB.
 *
 * Input file format (tab-separated, # comment lines):
 *   col 0  ISO        — 2-letter country code
 *   col 1  ISO3
 *   col 2  ISO-Numeric
 *   col 3  fips
 *   col 4  Country    — country name
 *   ... remaining columns ignored
 *
 * Usage:
 *   npm run import:countries
 *   npm run import:countries -- --file data/countryInfo.txt
 *   npm run import:countries -- --file data/countryInfo.txt --batch 200
 */

import '../src/config/env';
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import mongoose from 'mongoose';
import Country from '../src/models/Country';

// ── CLI argument parsing ──────────────────────────────────────────────────────

function getArg(flag: string, fallback: string): string {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

const FILE_PATH  = path.resolve(getArg('--file',  'data/countryInfo.txt'));
const BATCH_SIZE = parseInt(getArg('--batch', '200'), 10);

// ── Types ─────────────────────────────────────────────────────────────────────

interface CountryRecord {
  code: string;
  name: string;
}

// ── Parsing ───────────────────────────────────────────────────────────────────

function parseLine(line: string): CountryRecord | null {
  // Skip blank lines and comment / header lines
  if (!line.trim() || line.startsWith('#')) return null;

  const cols = line.split('\t');

  const code = cols[0]?.trim() ?? '';
  const name = cols[4]?.trim() ?? '';

  // Must be exactly 2 ASCII letters (ISO 3166-1 alpha-2)
  if (!/^[A-Za-z]{2}$/.test(code)) return null;

  // Country name must be non-empty
  if (!name) return null;

  return { code: code.toUpperCase(), name };
}

// ── Batch upsert ──────────────────────────────────────────────────────────────

async function flushBatch(batch: CountryRecord[]): Promise<number> {
  if (batch.length === 0) return 0;

  const ops = batch.map(r => ({
    updateOne: {
      filter: { code: r.code },
      update: { $set: r },
      upsert: true,
    },
  }));

  const result = await Country.bulkWrite(ops, { ordered: false });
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

  let batch:    CountryRecord[] = [];
  let processed = 0;
  let skipped   = 0;
  let written   = 0;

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
