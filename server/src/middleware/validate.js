import { badRequest } from '../utils/httpError.js';

/**
 * Validates req[source] against a zod schema and replaces it with the parsed
 * value, so controllers only ever see clean, typed input.
 */
export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((i) => ({
        field: i.path.join('.') || source,
        message: i.message,
      }));
      return next(badRequest('Validation failed', details));
    }
    // req.query is a getter in Express 5, so keep parsed values on req.valid.
    req.valid = { ...req.valid, [source]: result.data };
    next();
  };
}
