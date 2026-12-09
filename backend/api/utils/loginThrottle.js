/**
 * Per-account throttling of failed password logins, kept in Redis so that it
 * holds across backend instances and restarts.
 *
 * After MAX_FAILURES failed attempts on one account within WINDOW_SECONDS,
 * further attempts are refused until the window ends. If Redis cannot be
 * reached the throttle lets requests through (and logs it) rather than locking
 * everyone out.
 */
const Redis = require('ioredis');

const MAX_FAILURES = 10;
const WINDOW_SECONDS = 15 * 60;
const PREFIX = 'hcw:login-failures:';

let client;

function getClient() {
  if (!client) {
    client = new Redis({
      host: process.env.REDIS_HOST || '127.0.0.1',
      port: process.env.REDIS_PORT || 6379,
      password: process.env.REDIS_PASSWORD || undefined,
      // Queue commands while connecting, but give up quickly when Redis is
      // unreachable so that logins are not held up.
      maxRetriesPerRequest: 1,
      commandTimeout: 1000,
    });
    client.on('error', (err) => {
      sails.config.customLogger.log('error', `Login throttle Redis error: ${err?.message || err}`, null, 'server-action', null);
    });
  }
  return client;
}

function keyFor(account) {
  return PREFIX + String(account).trim().toLowerCase();
}

module.exports = {
  MAX_FAILURES,
  WINDOW_SECONDS,

  async isBlocked(account) {
    try {
      const failures = Number(await getClient().get(keyFor(account)));
      return failures >= MAX_FAILURES;
    } catch (err) {
      sails.config.customLogger.log('error', `Login throttle check failed: ${err?.message || err}`, null, 'server-action', null);
      return false;
    }
  },

  async recordFailure(account) {
    try {
      const key = keyFor(account);
      const failures = await getClient().incr(key);
      if (failures === 1) {
        await getClient().expire(key, WINDOW_SECONDS);
      }
    } catch (err) {
      sails.config.customLogger.log('error', `Login throttle update failed: ${err?.message || err}`, null, 'server-action', null);
    }
  },

  async clear(account) {
    try {
      await getClient().del(keyFor(account));
    } catch (err) {
      sails.config.customLogger.log('error', `Login throttle reset failed: ${err?.message || err}`, null, 'server-action', null);
    }
  },
};
