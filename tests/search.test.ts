import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import Country from '../src/models/Country';
import State   from '../src/models/State';
import City    from '../src/models/City';

// ─── Lifecycle ───────────────────────────────────────────────────────────────

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI!);

  // Seed reference data used across all tests
  await Country.insertMany([
    { name: 'India',          code: 'IN' },
    { name: 'United States',  code: 'US' },
    { name: 'Germany',        code: 'DE' },
  ]);

  await State.insertMany([
    { name: 'Telangana',   country_code: 'IN', state_code: '36' },
    { name: 'Maharashtra', country_code: 'IN', state_code: '16' },
    { name: 'California',  country_code: 'US', state_code: 'CA' },
    { name: 'New York',    country_code: 'US', state_code: 'NY' },
    { name: 'Bavaria',     country_code: 'DE', state_code: 'BY' },
  ]);

  await City.insertMany([
    { name: 'Hyderabad',     state_name: 'Telangana',   country_code: 'IN' },
    { name: 'Pune',          state_name: 'Maharashtra', country_code: 'IN' },
    { name: 'Mumbai',        state_name: 'Maharashtra', country_code: 'IN' },
    { name: 'Los Angeles',   state_name: 'California',  country_code: 'US' },
    { name: 'San Francisco', state_name: 'California',  country_code: 'US' },
    { name: 'New York City', state_name: 'New York',    country_code: 'US' },
    { name: 'Munich',        state_name: 'Bavaria',     country_code: 'DE' },
  ]);
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

// ─── GET /api/v1/search/countries ────────────────────────────────────────────

describe('GET /api/v1/search/countries', () => {

  describe('A — valid query', () => {
    it('returns matching countries case-insensitively', async () => {
      const res = await request(app).get('/api/v1/search/countries?q=ind');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.count).toBe(1);
      expect(res.body.data[0]).toMatchObject({ name: 'India', code: 'IN' });
    });

    it('partial match mid-word works', async () => {
      const res = await request(app).get('/api/v1/search/countries?q=tat');

      expect(res.status).toBe(200);
      // "United States" contains "tat"
      expect(res.body.data.some((c: { name: string }) => c.name === 'United States')).toBe(true);
    });

    it('returns empty array when no match', async () => {
      const res = await request(app).get('/api/v1/search/countries?q=zzzzz');

      expect(res.status).toBe(200);
      expect(res.body.count).toBe(0);
      expect(res.body.data).toEqual([]);
    });

    it('results are sorted alphabetically', async () => {
      const res = await request(app).get('/api/v1/search/countries?q=ia');

      expect(res.status).toBe(200);
      const names: string[] = res.body.data.map((c: { name: string }) => c.name);
      expect(names).toEqual([...names].sort());
    });
  });

  describe('B — validation errors', () => {
    it('returns 400 when q is missing', async () => {
      const res = await request(app).get('/api/v1/search/countries');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('returns 400 when q is a single character', async () => {
      const res = await request(app).get('/api/v1/search/countries?q=i');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });
});

// ─── GET /api/v1/search/states ───────────────────────────────────────────────

describe('GET /api/v1/search/states', () => {

  describe('A — query only', () => {
    it('returns states matching the query across all countries', async () => {
      const res = await request(app).get('/api/v1/search/states?q=new');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      // "New York" contains "new"
      const names: string[] = res.body.data.map((s: { name: string }) => s.name);
      expect(names).toContain('New York');
    });
  });

  describe('B — with country filter', () => {
    it('filters states to the specified country', async () => {
      const res = await request(app).get('/api/v1/search/states?q=an&country=IN');

      expect(res.status).toBe(200);
      const codes: string[] = res.body.data.map((s: { country_code: string }) => s.country_code);
      expect(codes.every(c => c === 'IN')).toBe(true);
    });

    it('is case-insensitive for the country param', async () => {
      const res = await request(app).get('/api/v1/search/states?q=York&country=us');

      expect(res.status).toBe(200);
      expect(res.body.count).toBe(1);
      expect(res.body.data[0].name).toBe('New York');
    });

    it('returns empty when country has no matching states', async () => {
      const res = await request(app).get('/api/v1/search/states?q=California&country=IN');

      expect(res.status).toBe(200);
      expect(res.body.count).toBe(0);
    });
  });

  describe('C — validation errors', () => {
    it('returns 400 when q is missing', async () => {
      const res = await request(app).get('/api/v1/search/states');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('returns 400 when q is too short', async () => {
      const res = await request(app).get('/api/v1/search/states?q=x');

      expect(res.status).toBe(400);
    });
  });
});

// ─── GET /api/v1/search/cities ───────────────────────────────────────────────

describe('GET /api/v1/search/cities', () => {

  describe('A — query only', () => {
    it('returns cities matching the query across all countries', async () => {
      const res = await request(app).get('/api/v1/search/cities?q=mu');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      // "Mumbai" and "Munich" both contain "mu"
      const names: string[] = res.body.data.map((c: { name: string }) => c.name);
      expect(names).toContain('Mumbai');
      expect(names).toContain('Munich');
    });
  });

  describe('B — with country filter', () => {
    it('filters cities to the specified country', async () => {
      const res = await request(app).get('/api/v1/search/cities?q=an&country=US');

      expect(res.status).toBe(200);
      const codes: string[] = res.body.data.map((c: { country_code: string }) => c.country_code);
      expect(codes.every(c => c === 'US')).toBe(true);
    });
  });

  describe('C — with state filter', () => {
    it('filters cities to the specified state (partial match)', async () => {
      const res = await request(app).get('/api/v1/search/cities?q=pu&state=Maharashtra');

      expect(res.status).toBe(200);
      expect(res.body.count).toBe(1);
      expect(res.body.data[0].name).toBe('Pune');
    });

    it('combined country + state filter narrows results', async () => {
      const res = await request(app)
        .get('/api/v1/search/cities?q=an&country=US&state=California');

      expect(res.status).toBe(200);
      const names: string[] = res.body.data.map((c: { name: string }) => c.name);
      // "San Francisco" matches "an" and is in California, US
      expect(names).toContain('San Francisco');
      // Must not include non-California US cities
      names.forEach(n => expect(['Los Angeles', 'San Francisco'].includes(n)).toBe(true));
    });
  });

  describe('D — no results', () => {
    it('returns empty array when nothing matches', async () => {
      const res = await request(app).get('/api/v1/search/cities?q=zznoexist');

      expect(res.status).toBe(200);
      expect(res.body.count).toBe(0);
      expect(res.body.data).toEqual([]);
    });
  });

  describe('E — validation errors', () => {
    it('returns 400 when q is missing', async () => {
      const res = await request(app).get('/api/v1/search/cities');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });
});
