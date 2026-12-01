import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createLogSchema,
  listLogsSchema,
  logIdSchema,
  startSchema,
  updateLogSchema,
} from '../validators/timeLogs.js';
import {
  createLog,
  deleteLog,
  getActive,
  listLogs,
  start,
  stop,
  updateLog,
} from '../controllers/timeLogController.js';

export const timeLogsRouter = Router();

timeLogsRouter.use(requireAuth);

timeLogsRouter.get('/active', getActive);
timeLogsRouter.post('/start', validate(startSchema), start);
timeLogsRouter.post('/:id/stop', validate(logIdSchema, 'params'), stop);
timeLogsRouter.get('/', validate(listLogsSchema, 'query'), listLogs);
timeLogsRouter.post('/', validate(createLogSchema), createLog);
timeLogsRouter.patch('/:id', validate(logIdSchema, 'params'), validate(updateLogSchema), updateLog);
timeLogsRouter.delete('/:id', validate(logIdSchema, 'params'), deleteLog);
