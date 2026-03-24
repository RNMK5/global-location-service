import Country from '../models/Country';
import State   from '../models/State';
import City    from '../models/City';

const LIMIT = 10;

function nameRegex(q: string): RegExp {
  // Escape special regex characters in the user input to prevent ReDoS
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(escaped, 'i');
}

export async function searchCountries(q: string) {
  return Country.find(
    { name: { $regex: nameRegex(q) } },
    'name code -_id',
  ).sort({ name: 1 }).limit(LIMIT).lean();
}

export async function searchStates(q: string, country?: string) {
  const filter: Record<string, unknown> = { name: { $regex: nameRegex(q) } };
  if (country) filter.country_code = country.toUpperCase();
  return State.find(
    filter,
    'name country_code -_id',
  ).sort({ name: 1 }).limit(LIMIT).lean();
}

export async function searchCities(q: string, country?: string, state?: string) {
  const filter: Record<string, unknown> = { name: { $regex: nameRegex(q) } };
  if (country) filter.country_code = country.toUpperCase();
  if (state)   filter.state_name   = { $regex: nameRegex(state) };
  return City.find(
    filter,
    'name state_name country_code -_id',
  ).sort({ name: 1 }).limit(LIMIT).lean();
}
