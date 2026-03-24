import { Router } from 'express';
import { countries, states, cities } from '../controllers/locationController';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get('/countries', asyncHandler(countries));
router.get('/states',    asyncHandler(states));
router.get('/cities',    asyncHandler(cities));

export default router;
