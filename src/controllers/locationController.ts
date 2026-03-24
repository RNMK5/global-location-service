import { Request, Response } from 'express';
import { getCountries, getStates, getCities } from '../services/locationService';
import { validateStatesQuery, validateCitiesQuery } from '../utils/validator';

export async function countries(_req: Request, res: Response): Promise<void> {
  const data = await getCountries();
  res.json({ success: true, count: data.length, data });
}

export async function states(req: Request, res: Response): Promise<void> {
  const { country } = req.query as Record<string, string | undefined>;
  validateStatesQuery(country);
  const data = await getStates(country!.trim());
  res.json({ success: true, count: data.length, data });
}

export async function cities(req: Request, res: Response): Promise<void> {
  const { country, state } = req.query as Record<string, string | undefined>;
  validateCitiesQuery(country, state);
  const data = await getCities(country!.trim(), state!.trim());
  res.json({ success: true, count: data.length, data });
}
