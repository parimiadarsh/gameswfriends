const { readdir, readFile } = require('fs/promises');
const path = require('path');
const { PGlite } = require('@electric-sql/pglite');
const pg = require('pg');

const databaseUrl = (process.env.DATABASE_URL || '').trim();
const published = (process.env.CURSOR_APP_ID || '').trim() !== '';
const cache = globalThis;

function pool() {
  cache.gwfPool ??= new pg.Pool({
    connectionString: databaseUrl,
    max: 5,
    connectionTimeoutMillis: 8000,
  });
  return cache.gwfPool;
}

async function sql(text, params = []) {
  if (databaseUrl !== '') {
    return (await pool().query(text, params)).rows;
  }
  const building = process.env.npm_lifecycle_event === 'build' || process.env.NEXT_PHASE === 'phase-production-build';
  if (published && !building) {
    throw new Error('DATABASE_URL is not set: declare the database in cursor-app.json and publish again');
  }
  cache.gwfLocal ??= startLocal().catch((error) => {
    cache.gwfLocal = undefined;
    throw error;
  });
  return (await (await cache.gwfLocal).query(text, params)).rows;
}

async function startLocal() {
  const db = new PGlite(process.env.NODE_ENV === 'production' ? undefined : '.pglite');
  try {
    await db.exec('create table if not exists schema_migrations (name text primary key)');
    const done = new Set((await db.query('select name from schema_migrations')).rows.map((row) => row.name));
    const dir = path.join(__dirname, '..', 'migrations');
    const files = (await readdir(dir).catch(() => [])).filter((file) => file.endsWith('.sql')).sort();
    for (const file of files.filter((name) => !done.has(name))) {
      const migration = await readFile(path.join(dir, file), 'utf8');
      await db.transaction(async (tx) => {
        await tx.exec(migration);
        await tx.query('insert into schema_migrations (name) values ($1)', [file]);
      });
    }
    return db;
  } catch (error) {
    await db.close().catch(() => undefined);
    throw error;
  }
}

async function withTransaction(fn) {
  if (databaseUrl !== '') {
    const client = await pool().connect();
    const query = async (text, params = []) => (await client.query(text, params)).rows;
    try {
      await client.query('BEGIN');
      const result = await fn(query);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }
  const building = process.env.npm_lifecycle_event === 'build' || process.env.NEXT_PHASE === 'phase-production-build';
  if (published && !building) {
    throw new Error('DATABASE_URL is not set: declare the database in cursor-app.json and publish again');
  }
  cache.gwfLocal ??= startLocal().catch((error) => {
    cache.gwfLocal = undefined;
    throw error;
  });
  const db = await cache.gwfLocal;
  return db.transaction(async (tx) => fn(async (text, params = []) => (await tx.query(text, params)).rows));
}

module.exports = { sql, withTransaction };
