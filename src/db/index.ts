import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import dotenv from 'dotenv';
import * as schema from './schema.ts';
import { isTransientPgConnectionError } from './pgErrorUtils.ts';

dotenv.config();

declare global {
  var _postgresPool: Pool | undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max: 10,
      idleTimeoutMillis: 20000,
      connectionTimeoutMillis: 20000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
    });

    global._postgresPool.on('error', (err) => {
      if (isTransientPgConnectionError(err)) {
        // Cloud SQL scale-to-zero / NAT proxies routinely close idle sockets;
        // pg.Pool automatically evicts the client and reconnects on the next query.
        console.warn(`Idle SQL pool connection recycled: ${err.message}`);
        return;
      }
      console.error('Unexpected error on idle SQL pool client:', err.message || err);
    });
  }
  return global._postgresPool;
};

export const pool = createPool();
export const db = drizzle(pool, { schema });
