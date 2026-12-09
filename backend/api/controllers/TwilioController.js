const twilio = require('twilio');

/**
 * Whether a callback really comes from Twilio: it signs each request with the
 * account's auth token over the URL it called (TWILIO_STATUS_CALLBACK_URL, the
 * one we give it when sending) and the POSTed parameters.
 */
function isSignedByTwilio(req) {
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const callbackUrl = process.env.TWILIO_STATUS_CALLBACK_URL;
  const signature = req.headers['x-twilio-signature'];
  if (!authToken || !callbackUrl || typeof signature !== 'string') {
    return false;
  }
  return twilio.validateRequest(authToken, signature, callbackUrl, req.body || {});
}

module.exports = {
  statusCallback: async (req, res) => {
    try {
      if (!isSignedByTwilio(req)) {
        sails.config.customLogger.log('warn', 'Twilio status callback rejected: missing or invalid signature', null, 'message', null);
        return res.forbidden();
      }

      const messageSid = req.body.MessageSid;
      const messageStatus = req.body.SmsStatus;

      if (typeof messageSid !== 'string' || !messageSid) {
        return res.badRequest();
      }

      if (typeof messageStatus === 'string' && messageStatus) {
        await PublicInvite.updateOne({
          whatsappMessageSid: messageSid,
        }).set({
          status: messageStatus.toUpperCase(),
        });
      }
      sails.config.customLogger.log('info', `Twilio status callback processed messageSid ${messageSid} messageStatus ${messageStatus}`, null, 'server-action', null);

      return res.ok();
    } catch (error) {
      sails.config.customLogger.log('error', 'Error handling Twilio status callback', {
        error: error?.message,
      }, 'server-action', null);
      return res.serverError();
    }
  }
};
