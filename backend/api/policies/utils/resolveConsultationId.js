/**
 * Resolve the consultation a request targets, for the access-control policies.
 *
 * The id can arrive through the route (`:consultation`), the body
 * (`consultation` or `consultationId`), the query string or a blueprint `where`
 * clause, and controllers do not all read it from the same place. Checking one
 * source while the action uses another would let a caller pass the policy with
 * a consultation of their own and act on someone else's, so every source that
 * is present must name the same consultation.
 *
 * Returns `{ id }` on success (id may be undefined when no source is present),
 * or `{ error }` with a message for a 400 response.
 */
module.exports = function resolveConsultationId(req) {
  const candidates = [];

  const add = (value) => {
    if (value === undefined || value === null || value === '') {
      return true;
    }
    if (typeof value !== 'string') {
      return false;
    }
    candidates.push(value);
    return true;
  };

  if (!add(req.params && req.params.consultation)
    || !add(req.body && req.body.consultation)
    || !add(req.body && req.body.consultationId)
    || !add(req.query && req.query.consultation)) {
    return { error: 'invalid consultation parameter' };
  }

  // Blueprints let the body override the query string, so a `where` in the body
  // would replace the one checked below. No client sends one.
  if (req.body && req.body.where !== undefined) {
    return { error: 'invalid where parameter' };
  }

  if (req.query && req.query.where !== undefined) {
    let where = req.query.where;
    if (typeof where === 'string') {
      try {
        where = JSON.parse(where);
      } catch (err) {
        return { error: 'invalid where parameter' };
      }
    }
    // A blueprint find with a `where` clause ignores the other query params,
    // so the clause itself must pin the consultation to a single id.
    if (!where || typeof where !== 'object' || Array.isArray(where)
      || typeof where.consultation !== 'string' || !where.consultation) {
      return { error: 'invalid where parameter' };
    }
    candidates.push(where.consultation);
  }

  if (new Set(candidates).size > 1) {
    return { error: 'conflicting consultation parameters' };
  }

  return { id: candidates[0] };
};
