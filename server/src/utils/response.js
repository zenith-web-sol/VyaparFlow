// Consistent API shape:
//   success: { success: true, message?, data }
//   error:   { success: false, message, details? }   (see middleware/error.js)

export const sendSuccess = (res, data = null, message = undefined, statusCode = 200) =>
  res.status(statusCode).json({ success: true, ...(message && { message }), data });

export const sendCreated = (res, data, message = 'Created') =>
  sendSuccess(res, data, message, 201);
