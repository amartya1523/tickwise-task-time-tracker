import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createTaskSchema,
  idParamSchema,
  listTasksSchema,
  suggestSchema,
  updateTaskSchema,
} from '../validators/tasks.js';
import {
  createTask,
  deleteTask,
  getTask,
  listTasks,
  suggest,
  updateTask,
} from '../controllers/taskController.js';

export const tasksRouter = Router();

tasksRouter.use(requireAuth);

tasksRouter.post('/suggest', validate(suggestSchema), suggest);
tasksRouter.get('/', validate(listTasksSchema, 'query'), listTasks);
tasksRouter.post('/', validate(createTaskSchema), createTask);
tasksRouter.get('/:id', validate(idParamSchema, 'params'), getTask);
tasksRouter.patch('/:id', validate(idParamSchema, 'params'), validate(updateTaskSchema), updateTask);
tasksRouter.delete('/:id', validate(idParamSchema, 'params'), deleteTask);
