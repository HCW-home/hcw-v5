const parseInviteId = require('./utils/parseInviteId');

module.exports = async function(req, res, proceed) {

  const ownerFilter = {

    type: 'PATIENT',

  };

  let queues = [];
  if (req.user.allowedQueues && req.user.allowedQueues.length > 0) {
    queues = req.user.allowedQueues.map(q => q.id);
  } else if (req.user.viewAllQueues) {
    queues = await Queue.find({});
    queues = queues.map(q => q.id);
  }

  ownerFilter.or = [
    {
      doctor: req.user.id
    },
    {

      queue: queues
    },
    {
      invitedBy: req.user.id
    }
  ];

  const { id: inviteId, error } = parseInviteId(req);
  if (error) {
    sails.config.customLogger.log('warn', `Rejected invite id: ${error}`, null, 'message', req.user?.id);
    return res.badRequest(error);
  }
  // Without an id in the route this is a list request, which must always be
  // filtered: an `invite` parameter alone does not restrict what the list returns.
  const isListRequest = !req.params.id && !req.params.invite;
  if (inviteId && !isListRequest) {
    ownerFilter.id = inviteId;
    const exists = await PublicInvite.count(ownerFilter);
    if (!exists) {
      const [consultation] = await Consultation.find({ invite: inviteId });
      if (consultation) {
        if (consultation.doctor === req.user.id || consultation.invitedBy === req.user.id) {
          return proceed();
        }
      }
      const [anonymousConsultation] = await AnonymousConsultation.find({ invite: inviteId });
      if (anonymousConsultation) {
        if (anonymousConsultation.doctor === req.user.id || anonymousConsultation.invitedBy === req.user.id) {
          return proceed();
        }
      }
      return res.notFound();
    }
  } else {
    let additionalWhere = {};
    if (req.query.where) {
      try {
        additionalWhere = JSON.parse(req.query.where);
      } catch (error) {
        return res.badRequest('Invalid `where` filter');
      }
    }

    req.query.where = JSON.stringify({
      and: [ownerFilter, additionalWhere],
    });
  }

   return proceed();
};
