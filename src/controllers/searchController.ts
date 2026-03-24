import { Request, Response } from 'express';
import { searchCountries, searchStates, searchCities } from '../services/searchService';
import { validateSearchQuery } from '../utils/validator';

export async function searchCountriesHandler(req: Request, res: Response): Promise<void> {
  const { q } = req.query as Record<string, string | undefined>;
  validateSearchQuery(q);
  const data = await searchCountries(q!.trim());
  res.json({ success: true, count: data.length, data });
}

export async function searchStatesHandler(req: Request, res: Response): Promise<void> {
  const { q, country } = req.query as Record<string, string | undefined>;
  validateSearchQuery(q);
  const data = await searchStates(q!.trim(), country?.trim());
  res.json({ success: true, count: data.length, data });
}

export async function searchCitiesHandler(req: Request, res: Response): Promise<void> {
  const { q, country, state } = req.query as Record<string, string | undefined>;
  validateSearchQuery(q);
  const data = await searchCities(q!.trim(), country?.trim(), state?.trim());
  res.json({ success: true, count: data.length, data });
}
