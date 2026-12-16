/**
 * Detects transient PostgreSQL / TCP connection errors caused by idle timeouts,
 * Cloud SQL scale-to-zero shutdowns, or brief network resets.
 */
const TRANSIENT_PG_CODES = new Set([
  '57P01', // admin_shutdown
  '57P02', // crash_shutdown
  '57P03', // cannot_connect_now (starting up)
  '08000', // connection_exception
  '08001', // sqlclient_unable_to_establish_sqlconnection
  '08003', // connection_does_not_exist
  '08006', // connection_failure
  'ECONNRESET',
  'EPIPE',
  'ETIMEDOUT',
  'ECONNREFUSED',
]);

const TRANSIENT_MESSAGE_PATTERNS = [
  /connection terminated unexpectedly/i,
  /connection terminated/i,
  /client has encountered a connection error/i,
  /terminating connection due to administrator command/i,
  /the database system is starting up/i,
  /socket hang up/i,
  /read ECONNRESET/i,
  /write EPIPE/i,
];

export function isTransientPgConnectionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as { code?: unknown; message?: unknown; cause?: unknown };

  if (typeof record.code === 'string' && TRANSIENT_PG_CODES.has(record.code)) {
    return true;
  }

  if (typeof record.message === 'string') {
    for (const pattern of TRANSIENT_MESSAGE_PATTERNS) {
      if (pattern.test(record.message)) return true;
    }
  }

  if (record.cause && record.cause !== err) {
    return isTransientPgConnectionError(record.cause);
  }

  return false;
}
