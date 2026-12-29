/**
 * Resolve the invite a request targets, for isInviteOwner.
 *
 * The id can arrive through the route (`:invite` or `:id`), the body or the
 * query string, and controllers read it from the route. Every source that is
 * present must therefore name the same invite: otherwise a caller could pass
 * the policy with an invite of their own and act on someone else's.
 *
 * Returns `{ id }` (id may be undefined when no source is present), or
 * `{ error }` with a message for a 400 response.
 */
module.exports = function (req) {
  // Blueprints let the body override the query string, so a `where` in the body
  // would replace the owner filter isInviteOwner puts in the query.
  if (req.body && req.body.where !== undefined) {
    return { error: 'invalid where parameter' };
  }

  const candidates = [];
  const sources = [
    req.body ? req.body.invite : undefined,
    req.params.invite,
    req.query.invite,
    req.params.id,
  ];
  for (const value of sources) {
    if (value === undefined || value === null || value === '') {
      continue;
    }
    if (typeof value !== 'string') {
      return { error: 'invalid invite parameter' };
    }
    candidates.push(value);
  }

  if (!candidates.length && req.query.where) {
    let where;
    try {
      where = JSON.parse(req.query.where);
    } catch (err) {
      sails.config.customLogger.log('error', 'Invalid where parameter for invite ID', { error: err?.message || err }, 'message', req.user?.id);
      return { error: 'invalid where parameter' };
    }
    if (where && where.invite !== undefined) {
      if (typeof where.invite !== 'string') {
        return { error: 'invalid where parameter' };
      }
      candidates.push(where.invite);
    }
  }

  if (new Set(candidates).size > 1) {
    return { error: 'conflicting invite parameters' };
  }

  return { id: candidates[0] };
};
