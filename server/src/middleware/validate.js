// Usage: validate({ body: someZodSchema, query: otherSchema })
// Replaces req.body/query/params with the parsed (cleaned, typed) values and
// forwards any ZodError to the central error handler (-> 400 with details).
export const validate = (schemas) => (req, res, next) => {
  try {
    if (schemas.body) req.body = schemas.body.parse(req.body ?? {});
    if (schemas.query) req.query = schemas.query.parse(req.query);
    if (schemas.params) req.params = schemas.params.parse(req.params);
    next();
  } catch (err) {
    next(err);
  }
};
