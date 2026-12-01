import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { dailySchema, weeklySchema } from '../validators/summary.js';
import { daily, weekly } from '../controllers/summaryController.js';

export const summaryRouter = Router();

summaryRouter.use(requireAuth);
summaryRouter.get('/daily', validate(dailySchema, 'query'), daily);
summaryRouter.get('/weekly', validate(weeklySchema, 'query'), weekly);
