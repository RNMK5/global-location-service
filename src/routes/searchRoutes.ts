import { Router } from 'express';
import {
  searchCountriesHandler,
  searchStatesHandler,
  searchCitiesHandler,
} from '../controllers/searchController';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get('/search/countries', asyncHandler(searchCountriesHandler));
router.get('/search/states',    asyncHandler(searchStatesHandler));
router.get('/search/cities',    asyncHandler(searchCitiesHandler));

export default router;
