import ActivityLog from '../models/ActivityLog.js';

// Writing is best-effort: a failure to log must never break the action it describes.
export async function logActivity(user, { action, entityType, entityId, summary }) {
  try {
    await ActivityLog.create({
      business: user.business,
      actor: user.id,
      actorName: user.name,
      actorRole: user.role,
      action,
      entityType,
      entityId,
      summary: String(summary).slice(0, 300),
    });
  } catch (error) {
    console.error('Could not write activity log:', error.message);
  }
}

export async function listActivity(user, { page, limit, group, actor, from, to }) {
  const filter = { business: user.business };
  // "group" is the first part of the action: "order" matches order.created, order.cancelled
  if (group) filter.action = new RegExp(`^${group}\\.`);
  if (actor) filter.actor = actor;
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(`${from}T00:00:00Z`);
    if (to) filter.createdAt.$lt = new Date(new Date(`${to}T00:00:00Z`).getTime() + 86_400_000);
  }
  const [rows, total] = await Promise.all([
    ActivityLog.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    ActivityLog.countDocuments(filter),
  ]);
  return {
    items: rows.map((row) => row.toJSON()),
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  };
}
