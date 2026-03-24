import express from 'express';
import { rateLimit } from 'express-rate-limit';
import lookupRoutes from './routes/lookupRoutes';
import locationRoutes from './routes/locationRoutes';
import searchRoutes from './routes/searchRoutes';
import { errorHandler } from './middleware/errorHandler';

const app = express();

app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

const lookupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' },
});

app.use('/api/v1/lookup', lookupLimiter);
app.use('/api/v1', lookupRoutes);
app.use('/api/v1', locationRoutes);
app.use('/api/v1', searchRoutes);

app.use(errorHandler);

export default app;
