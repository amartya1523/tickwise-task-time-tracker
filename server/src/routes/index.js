import { Router } from 'express';
import { authRouter } from './auth.js';
import { tasksRouter } from './tasks.js';
import { timeLogsRouter } from './timeLogs.js';
import { summaryRouter } from './summary.js';

export const apiRouter = Router();

apiRouter.use('/auth', authRouter);
apiRouter.use('/tasks', tasksRouter);
apiRouter.use('/time-logs', timeLogsRouter);
apiRouter.use('/summary', summaryRouter);
