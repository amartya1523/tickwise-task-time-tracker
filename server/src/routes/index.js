import { Router } from 'express';
import { authRouter } from './auth.js';
import { tasksRouter } from './tasks.js';

export const apiRouter = Router();

apiRouter.use('/auth', authRouter);
apiRouter.use('/tasks', tasksRouter);
