import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import PostalCode from '../src/models/PostalCode';
import * as fallbackService from '../src/services/fallbackService';

// Mock the external fallback so tests never hit the real Zippopotam API
jest.mock('../src/services/fallbackService');

const mockFetch = fallbackService.fetchFromZippopotam as jest.MockedFunction<
  typeof fallbackService.fetchFromZippopotam
>;

// ─── Lifecycle ───────────────────────────────────────────────────────────────

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI!);
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await PostalCode.deleteMany({});
});

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('GET /api/v1/lookup', () => {

  // ── A: DB hit ──────────────────────────────────────────────────────────────
  describe('A — DB hit', () => {
    it('returns 200 with correct data when record exists in DB', async () => {
      await PostalCode.create({
        postal_code:  '500001',
        country_code: 'IN',
        state_name:   'Telangana',
        city_name:    'Hyderabad',
      });

      const res = await request(app)
        .get('/api/v1/lookup?postal_code=500001&country_code=IN');

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        success: true,
        data: {
          postal_code:  '500001',
          country_code: 'IN',
          state_name:   'Telangana',
          city_name:    'Hyderabad',
        },
      });
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  // ── B: Fallback hit ────────────────────────────────────────────────────────
  describe('B — Fallback hit (Zippopotam)', () => {
    it('fetches from external API when not in DB, saves and returns data', async () => {
      mockFetch.mockResolvedValueOnce({
        postal_code:  '10001',
        country_code: 'US',
        state_name:   'New York',
        city_name:    'New York City',
      });

      const res = await request(app)
        .get('/api/v1/lookup?postal_code=10001&country_code=US');

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        success: true,
        data: {
          postal_code:  '10001',
          country_code: 'US',
          state_name:   'New York',
          city_name:    'New York City',
        },
      });
      expect(mockFetch).toHaveBeenCalledTimes(1);

      const saved = await PostalCode.findOne({ postal_code: '10001' });
      expect(saved).not.toBeNull();
    });
  });

  // ── C: Cache (second request from DB) ─────────────────────────────────────
  describe('C — Second request served from DB', () => {
    it('does not call the fallback API on a repeated request', async () => {
      mockFetch.mockResolvedValueOnce({
        postal_code:  '10001',
        country_code: 'US',
        state_name:   'New York',
        city_name:    'New York City',
      });

      // First call — triggers fallback, auto-saves to DB
      await request(app).get('/api/v1/lookup?postal_code=10001&country_code=US');

      // Second call — must come from DB
      const res = await request(app)
        .get('/api/v1/lookup?postal_code=10001&country_code=US');

      expect(res.status).toBe(200);
      expect(mockFetch).toHaveBeenCalledTimes(1); // never called a second time
    });
  });

  // ── D: Invalid input ───────────────────────────────────────────────────────
  describe('D — Invalid input', () => {
    it('returns 400 when postal_code is missing', async () => {
      const res = await request(app).get('/api/v1/lookup');

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ success: false });
    });

    it('returns 400 when postal_code is too short (< 3 chars)', async () => {
      const res = await request(app).get('/api/v1/lookup?postal_code=AB');

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ success: false });
    });

    it('returns 400 when country_code is not a 2-letter code', async () => {
      const res = await request(app)
        .get('/api/v1/lookup?postal_code=500001&country_code=IND');

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ success: false });
    });
  });

  // ── E: Not found ───────────────────────────────────────────────────────────
  describe('E — Not found', () => {
    it('returns 404 when postal code is not found in DB or external API', async () => {
      mockFetch.mockResolvedValueOnce(null);

      const res = await request(app)
        .get('/api/v1/lookup?postal_code=000000&country_code=US');

      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        success:  false,
        message: 'Postal code not found',
      });
    });
  });
});
