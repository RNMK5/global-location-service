import { Request, Response } from 'express';
import { findByPostalCode } from '../services/lookupService';
import { validateLookupQuery } from '../utils/validator';
import { ApiError } from '../utils/apiError';

export async function lookup(req: Request, res: Response): Promise<void> {
  const { postal_code, country_code } = req.query as Record<string, string | undefined>;

  validateLookupQuery(postal_code, country_code);

  const result = await findByPostalCode(postal_code!.trim(), country_code?.trim() ?? 'US');

  if (!result) {
    throw new ApiError(404, 'Postal code not found');
  }

  res.json({
    success: true,
    data: {
      postal_code:  result.postal_code,
      country_code: result.country_code,
      state_name:   result.state_name,
      city_name:    result.city_name,
    },
  });
}
