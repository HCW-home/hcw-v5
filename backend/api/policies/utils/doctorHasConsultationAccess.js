/**
 * Whether a doctor or admin may act on a consultation, mirroring what
 * Consultation.getUserConsultationsFilter shows them:
 * - one they accepted, or one assigned to them;
 * - any consultation of a shared queue (shareWhenOpened) they have access to;
 * - a consultation nobody accepted yet, in one of their queues (every queue
 *   for admins and accounts with viewAllQueues).
 */
module.exports = async function doctorHasConsultationAccess(user, consultationId) {
  const mine = await Consultation.count({
    id: consultationId,
    or: [{ acceptedBy: user.id }, { doctor: user.id }],
  });
  if (mine) {
    return true;
  }

  const consultation = await Consultation.findOne({ id: consultationId }).populate('queue');
  if (!consultation || !consultation.queue) {
    return false;
  }

  const seesAllQueues = user.viewAllQueues || user.role === 'admin';
  const queueId = consultation.queue.id.toString();
  const hasQueueAccess = seesAllQueues
    || (user.allowedQueues || []).some((q) => q.id.toString() === queueId);
  if (!hasQueueAccess) {
    return false;
  }

  return Boolean(consultation.queue.shareWhenOpened || !consultation.acceptedBy);
};
