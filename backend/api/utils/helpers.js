const validator = require('validator');

function parseTime(value, defaultValue) {
  if (!value) return defaultValue;

  const timeUnit = value.slice(-1);
  const timeValue = parseInt(value.slice(0, -1), 10);

  switch (timeUnit) {
    case 's':
      return timeValue * 1000;
    case 'm':
      return timeValue * 60 * 1000;
    case 'h':
      return timeValue * 60 * 60 * 1000;
    case 'd':
      return timeValue * 24 * 60 * 60 * 1000;
    default:
      return defaultValue;
  }
}

function escapeHtml(str) {
  if (typeof str !== 'string') return str;
  const tagPattern = /<\/?[a-z][\s\S]*?>/i;

  if (!tagPattern.test(str)) {
    return str;
  }

  const escapeMap = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    '\'': '&#x27;',
  };

  return str.replace(/[&<>"']/g, (char) => escapeMap[char]);
}

// Invite and expert tokens are 32 random bytes in hex (see PublicInvite).
// Checking this before a query matters: Waterline reads an object such as
// { startsWith: 'a' } as an operator, which would let a caller guess a token
// one character at a time.
function isInviteToken(value) {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
}

function sanitizeMetadata(obj, seen = new WeakSet()) {
  if (obj === null || obj === undefined) return obj;

  const t = typeof obj;

  if (t === 'string' || t === 'number' || t === 'boolean') {
    return obj;
  }

  if (Array.isArray(obj)) {
    if (seen.has(obj)) throw new Error('Circular reference in metadata');
    seen.add(obj);
    return obj.map(v => sanitizeMetadata(v, seen));
  }

  if (t === 'object' && obj.constructor === Object) {
    if (seen.has(obj)) throw new Error('Circular reference in metadata');
    seen.add(obj);
    return Object.fromEntries(
      Object.entries(obj).map(([k, v]) => {
        if (typeof k !== 'string') {
          throw new Error(`Invalid key type: ${typeof k}`);
        }
        return [k, sanitizeMetadata(v, seen)];
      })
    );
  }

  throw new Error(`Unsupported metadata type: ${Object.prototype.toString.call(obj)}`);
}

async function recreateTTLIndex(collection, field, expireAfterSeconds) {
  const indexName = `${field}_1`;
  const db = Consultation.getDatastore().manager;

  const collections = await db.listCollections().toArray();
  const collectionName = collection.collectionName;
  const collectionExists = collections.some(col => col.name === collectionName);

  if (!collectionExists) {
    sails.config.customLogger.log('error', `Collection '${collectionName}' does not exist. Cannot create TTL index.`);
    return;
  }

  try {
    await collection.dropIndex(indexName);
    sails.config.customLogger.log('info', `Dropped existing TTL index: ${indexName}`, null, 'server-action');
  } catch (err) {
    if (err?.codeName !== 'IndexNotFound') {
      throw err;
    }
  }
  await collection.createIndex({ [field]: 1 }, { expireAfterSeconds });
  sails.config.customLogger.log('info', `Created TTL index on '${field}' with expiry: ${expireAfterSeconds}s`, null, 'server-action');
}

function cleanPhoneNumberForTwilio(number) {
  let cleaned = number.replace(/[^+\d]/g, '');
  if (!cleaned.startsWith('+')) {
    cleaned = `+${cleaned}`;
  }

  return cleaned;
}

// Delivery errors raised by the sms helper, with the key of their translated message
const DELIVERY_ERROR_MESSAGE_KEYS = new Map([
  ['WHATSAPP_RECIPIENT_REJECTED', 'invite whatsapp number rejected'],
  ['WHATSAPP_SENDING_FAILED', 'invite whatsapp sending failed'],
  ['SMS_SENDING_FAILED', 'invite sms sending failed'],
]);

// Translated message for a delivery error raised by the sms helper, null for any other error
function getDeliveryErrorMessage(error, locale) {
  const key = DELIVERY_ERROR_MESSAGE_KEYS.get(error?.name);
  return key ? sails._t(locale, key, { phoneNumber: error.phoneNumber }) : null;
}

module.exports = {
  parseTime,
  escapeHtml,
  isInviteToken,
  sanitizeMetadata,
  recreateTTLIndex,
  cleanPhoneNumberForTwilio,
  getDeliveryErrorMessage
};
