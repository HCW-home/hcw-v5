/**
 * Guards the consultation `destroy` blueprint (DELETE /api/v1/consultation/:id).
 *
 * Admins may delete any consultation; a patient or nurse only one they own
 * (the patient app uses it to cancel a request).
 */
module.exports = async function (req, res, proceed) {
  const { user } = req;
  if (!user) {
    return res.forbidden();
  }
  if (user.role === 'admin') {
    return proceed();
  }
  if (user.role !== 'patient' && user.role !== 'nurse') {
    return res.forbidden();
  }

  const consultationId = req.params.id;
  if (typeof consultationId !== 'string' || !consultationId) {
    return res.badRequest('invalid consultation parameter');
  }

  try {
    const owned = await Consultation.count({ id: consultationId, owner: user.id });
    if (!owned) {
      sails.config.customLogger.log('warn', `Forbidden: user cannot delete consultation ${consultationId}`, null, 'message', user.id);
      return res.forbidden();
    }
  } catch (err) {
    sails.config.customLogger.log('error', 'Error checking consultation ownership before delete', { consultationId, error: err?.message || err }, 'server-action', user.id);
    return res.serverError();
  }
  return proceed();
};
