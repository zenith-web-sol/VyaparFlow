import { HANDLERS } from '../activity/handlers.js';
import { logActivity } from '../services/activity.service.js';

// Put track('order.created') right before the controller on a route:
//   router.post('/', validate(...), track('order.created'), controller.create)
//
// After the route has SUCCEEDED (status below 400), it writes an activity-log row and
// creates any notifications, then sends the response. Doing this before the response
// leaves means the log is already there when the browser asks for it. Problems in here
// are logged and swallowed: tracking can never turn a successful action into an error.
export const track = (action) => (req, res, next) => {
  const handler = HANDLERS[action];
  if (!handler) throw new Error(`track(): unknown action "${action}"`);

  const send = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode >= 400 || !req.user) return send(body);
    (async () => {
      try {
        const data = body?.data ?? {};
        const info = handler.describe(req, data);
        await logActivity(req.user, { action, ...info });
        if (handler.notify) await handler.notify(req.user, data);
      } catch (error) {
        console.error(`Tracking "${action}" failed:`, error.message);
      }
    })().finally(() => send(body));
    return res;
  };
  next();
};
