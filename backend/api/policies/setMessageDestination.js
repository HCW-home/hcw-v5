const resolveConsultationId = require("./utils/resolveConsultationId");

module.exports = async function (req, res, proceed) {

  let consultation;
  const { user } = req;
  const { id: consultationId, error } = resolveConsultationId(req);
  if (error) {
    sails.config.customLogger.log('warn', `Rejected consultation id: ${error}`, null, 'message', user?.id);
    return res.badRequest(error);
  }
  if (!consultationId) {
    return res.forbidden();
  }

  if (user.role === sails.config.globals.ROLE_DOCTOR || user.role === sails.config.globals.ROLE_ADMIN) {
    const consultationData = await Consultation.findOne({ id: consultationId }).populate('queue');

    if (consultationData) {
      const queueId = consultationData.queue && consultationData.queue.id ? consultationData.queue.id.toString() : null;
      const userHasQueueAccess = !!queueId && (
        req.user.viewAllQueues ||
        (req.user.allowedQueues && req.user.allowedQueues.some(q => q.id.toString() === queueId))
      );
      const isPending = consultationData.status === 'pending' && !consultationData.acceptedBy;

      // The doctor who accepted the consultation can always respond
      const isAcceptedByUser = consultationData.acceptedBy === user.id;
      // A pending consultation can be answered by the doctor it was assigned to,
      // or by a member of its queue (same rule as reading messages in isConsultationOwner)
      const canRespondToPending = isPending && (consultationData.doctor === user.id || userHasQueueAccess);
      // Shared queues stay open to their members even once a colleague accepted the consultation
      const canRespondInSharedQueue = !!consultationData.queue && consultationData.queue.shareWhenOpened && userHasQueueAccess;

      if (isAcceptedByUser || canRespondToPending || canRespondInSharedQueue) {
        consultation = consultationData;
      }
    }
  }

  if (user.role === sails.config.globals.ROLE_NURSE || user.role === sails.config.globals.ROLE_PATIENT) {
    consultation = await Consultation.findOne(
        { owner: user.id, _id: consultationId }
    );
  }

  if (user.role === sails.config.globals.ROLE_EXPERT) {
    consultation = await Consultation.findOne({
      id: consultationId,
      experts: req.user.id
    });
  }

  if (!consultation) {
    return res.forbidden();
  }
  // if consultation it's closed it's forbidden to add a comment
  else if (consultation.status === 'closed') {
    res.status(403);
    return res.json({ message: 'closed' });
  }

  req.body.from = user.id;
  // Ignore the "to" sent through the api
  req.body.to = null;

  // Determine the message destination based on sender's role and consultation state
  if (user.role === sails.config.globals.ROLE_DOCTOR || user.role === sails.config.globals.ROLE_ADMIN) {
    // Doctor/Admin sending message -> send to patient/owner
    req.body.to = consultation.owner;
  } else if (user.role === sails.config.globals.ROLE_NURSE || user.role === sails.config.globals.ROLE_PATIENT) {
    // Patient/Nurse sending message -> send to doctor (if assigned)
    if (consultation.acceptedBy) {
      req.body.to = consultation.acceptedBy;
    } else if (consultation.doctor) {
      req.body.to = consultation.doctor;
    }
    // If no doctor assigned yet (pending consultation), to remains null (broadcast to queue)
  } else if (user.role === sails.config.globals.ROLE_EXPERT) {
    // Expert sending message -> send to doctor or owner based on consultation state
    if (consultation.acceptedBy) {
      req.body.to = consultation.acceptedBy;
    } else {
      req.body.to = consultation.owner;
    }
  } else if (user.role === sails.config.globals.ROLE_TRANSLATOR) {
    // Translator sending message -> typically to owner, but could be to doctor
    if (consultation.acceptedBy && consultation.acceptedBy !== user.id) {
      req.body.to = consultation.acceptedBy;
    } else {
      req.body.to = consultation.owner;
    }
  } else if (user.role === sails.config.globals.ROLE_GUEST) {
    // Guest sending message -> typically to owner or doctor
    if (consultation.acceptedBy) {
      req.body.to = consultation.acceptedBy;
    } else {
      req.body.to = consultation.owner;
    }
  }

  return proceed();
};
