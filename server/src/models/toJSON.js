// Shared JSON clean-up: expose `id`, hide Mongo internals and the password hash.
export function cleanJSON(doc, ret) {
  ret.id = ret._id.toString();
  delete ret._id;
  delete ret.__v;
  delete ret.passwordHash;
  return ret;
}
