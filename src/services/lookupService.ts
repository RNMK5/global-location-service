import PostalCode from '../models/PostalCode';
import { fetchFromZippopotam, PostalCodeData } from './fallbackService';

/**
 * 1. Check DB first.
 * 2. If not found, fetch from Zippopotam using country_code hint (default: US).
 * 3. Persist the result so the next request is served from DB.
 */
export async function findByPostalCode(
  postal_code: string,
  country_code = 'US',
): Promise<PostalCodeData | null> {
  const existing = await PostalCode.findOne({ postal_code }).lean();
  if (existing) return existing as PostalCodeData;

  const fetched = await fetchFromZippopotam(postal_code, country_code);
  if (!fetched) return null;

  const saved = await PostalCode.create(fetched);
  return saved.toObject() as PostalCodeData;
}
