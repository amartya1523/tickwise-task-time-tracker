import { z } from 'zod';

export const STATUSES = ['pending', 'in_progress', 'completed'];
export const PRIORITIES = ['low', 'medium', 'high'];

const title = z.string().trim().min(1, 'Title is required').max(120, 'Title is too long');
const description = z.string().trim().max(2000, 'Description is too long');
const dueDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must be YYYY-MM-DD')
  .nullable();

export const suggestSchema = z.object({
  input: z.string().trim().min(2, 'Describe the task in a few words').max(300),
});

export const createTaskSchema = z.object({
  title,
  description: description.default(''),
  status: z.enum(STATUSES).default('pending'),
  priority: z.enum(PRIORITIES).default('medium'),
  dueDate: dueDate.optional().default(null),
  originalInput: z.string().trim().max(300).optional(),
});

export const updateTaskSchema = z
  .object({
    title,
    description,
    status: z.enum(STATUSES),
    priority: z.enum(PRIORITIES),
    dueDate,
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Provide at least one field to update');

export const listTasksSchema = z.object({
  status: z.enum(STATUSES).optional(),
  q: z.string().trim().max(100).optional(),
});

export const idParamSchema = z.object({
  id: z.string().uuid('Invalid task id'),
});
