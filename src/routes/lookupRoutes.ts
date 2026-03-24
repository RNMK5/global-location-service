import { Router } from 'express';
import { lookup } from '../controllers/lookupController';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get('/lookup', asyncHandler(lookup));

export default router;
