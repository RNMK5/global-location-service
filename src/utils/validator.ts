import { ApiError } from './apiError';

/** postal_code: required, 3–10 alphanumeric characters */
const POSTAL_CODE_RE = /^[A-Z0-9\s\-]{3,10}$/i;

/** country_code: exactly 2 uppercase letters (ISO 3166-1 alpha-2) */
const COUNTRY_CODE_RE = /^[A-Z]{2}$/i;

export function validateLookupQuery(
  postal_code: string | undefined,
  country_code: string | undefined,
): void {
  if (!postal_code || !postal_code.trim()) {
    throw new ApiError(400, 'postal_code query parameter is required');
  }

  if (!POSTAL_CODE_RE.test(postal_code.trim())) {
    throw new ApiError(400, 'postal_code must be 3–10 alphanumeric characters');
  }

  if (country_code && !COUNTRY_CODE_RE.test(country_code.trim())) {
    throw new ApiError(400, 'country_code must be a 2-letter ISO country code');
  }
}

export function validateStatesQuery(country: string | undefined): void {
  if (!country || !country.trim()) {
    throw new ApiError(400, 'country query parameter is required');
  }
  if (!COUNTRY_CODE_RE.test(country.trim())) {
    throw new ApiError(400, 'country must be a 2-letter ISO country code');
  }
}

export function validateCitiesQuery(
  country: string | undefined,
  state: string | undefined,
): void {
  if (!country || !country.trim()) {
    throw new ApiError(400, 'country query parameter is required');
  }
  if (!COUNTRY_CODE_RE.test(country.trim())) {
    throw new ApiError(400, 'country must be a 2-letter ISO country code');
  }
  if (!state || !state.trim()) {
    throw new ApiError(400, 'state query parameter is required');
  }
}

export function validateSearchQuery(q: string | undefined): void {
  if (!q || !q.trim()) {
    throw new ApiError(400, 'q query parameter is required');
  }
  if (q.trim().length < 2) {
    throw new ApiError(400, 'q must be at least 2 characters');
  }
}
