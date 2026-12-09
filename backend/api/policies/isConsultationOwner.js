const resolveConsultationId = require("./utils/resolveConsultationId");
const doctorHasConsultationAccess = require("./utils/doctorHasConsultationAccess");
module.exports = async function (req, res, proceed) {
  const { id: consultationId, error } = resolveConsultationId(req);
  if (error) {
    sails.config.customLogger.log('warn', `Rejected consultation id: ${error}`, null, 'message', req.user?.id);
    return res.badRequest(error);
  }

  if (!consultationId) {
    return res.notFound();
  }

  let consultationExists;
  try {
    consultationExists = await Consultation.count({
      id: consultationId
    });

    if (!consultationExists) {
      sails.config.customLogger.log('warn', `Consultation not found: ${consultationId}`, null, 'message', req.user?.id);
      return res.notFound('Consultation not found');
    }
  } catch (err) {
    sails.config.customLogger.log('error', 'Error checking consultation existence', { consultationId, error: err?.message || err }, 'server-action', req.user?.id);
    return res.serverError('Server error');
  }

  let consultation;
  const { role } = req.user;
  try {
    if (role === "nurse" || role === "patient") {
    consultation = await Consultation.count({
      id: consultationId,
      owner: req.user.id,
    });
  } else if (role === "doctor" || role === "admin") {
    consultation = await doctorHasConsultationAccess(req.user, consultationId);
  } else if (role === "scheduler") {
    consultation = await Consultation.count({
      id: consultationId,
      invitedBy: req.user.id,
    });
  } else if (role === "translator") {
    consultation = await Consultation.count({
      id: consultationId,
      translator: req.user.id,
    });
  } else if (role === "guest") {
    consultation = await Consultation.count({
      id: consultationId,
      guest: req.user.id,
    });
  } else if (role === "expert") {
    consultation = await Consultation.count({
      id: consultationId,
      experts: req.user.id,
    });
    } else {
      sails.config.customLogger.log('warn', `Unknown role: ${role}`, null, 'message', req.user?.id);
      return res.forbidden('Invalid user role');
    }
  } catch (err) {
    sails.config.customLogger.log('error', 'Error checking consultation access', { consultationId, error: err?.message || err }, 'server-action', req.user?.id);
    return res.serverError('Server error');
  }

  if (!consultation) {
    sails.config.customLogger.log('warn', `Forbidden: User does not have access to consultation ${consultationId}`, null, 'message', req.user?.id);
    return res.forbidden('You do not have permission to access this consultation');
  }

  return proceed();
};
