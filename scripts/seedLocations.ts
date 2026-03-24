import '../src/config/env';
import mongoose from 'mongoose';
import Country from '../src/models/Country';
import State from '../src/models/State';
import City from '../src/models/City';

const MONGO_URI = process.env.MONGO_URI as string;

const countries = [
  { code: 'IN', name: 'India' },
  { code: 'US', name: 'United States' },
];

const states = [
  { name: 'Telangana',      country_code: 'IN' },
  { name: 'Maharashtra',    country_code: 'IN' },
  { name: 'California',     country_code: 'US' },
  { name: 'New York',       country_code: 'US' },
];

const cities = [
  { name: 'Hyderabad',     state_name: 'Telangana',   country_code: 'IN' },
  { name: 'Warangal',      state_name: 'Telangana',   country_code: 'IN' },
  { name: 'Mumbai',        state_name: 'Maharashtra', country_code: 'IN' },
  { name: 'Pune',          state_name: 'Maharashtra', country_code: 'IN' },
  { name: 'Los Angeles',   state_name: 'California',  country_code: 'US' },
  { name: 'New York City', state_name: 'New York',    country_code: 'US' },
];

async function seed(): Promise<void> {
  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB');

  await Country.deleteMany({});
  await State.deleteMany({});
  await City.deleteMany({});

  await Country.insertMany(countries);
  await State.insertMany(states);
  await City.insertMany(cities);

  console.log(`Seeded: ${countries.length} countries, ${states.length} states, ${cities.length} cities`);
  await mongoose.disconnect();
}

seed().catch(err => { console.error(err); process.exit(1); });
