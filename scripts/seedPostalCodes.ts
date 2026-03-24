import '../src/config/env';
import mongoose from 'mongoose';
import PostalCode from '../src/models/PostalCode';

const MONGO_URI = process.env.MONGO_URI as string;

const samples = [
  { postal_code: '500001', country_code: 'IN', state_name: 'Telangana',  city_name: 'Hyderabad'     },
  { postal_code: '110001', country_code: 'IN', state_name: 'Delhi',      city_name: 'New Delhi'     },
  { postal_code: '90210',  country_code: 'US', state_name: 'California', city_name: 'Beverly Hills' },
];

async function seed(): Promise<void> {
  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB');

  await PostalCode.deleteMany({ postal_code: { $in: samples.map(s => s.postal_code) } });
  await PostalCode.insertMany(samples);

  console.log(`Inserted ${samples.length} sample postal codes`);
  await mongoose.disconnect();
}

seed().catch(err => { console.error(err); process.exit(1); });
