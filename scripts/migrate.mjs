import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { Pool } from 'pg';

const connectionString =
  process.env.EMEROTK_POSTGRES_URL_NON_POOLING ||
  process.env.emerotk_POSTGRES_URL_NON_POOLING ||
  process.env.EMEROTK_POSTGRES_URL ||
  process.env.emerotk_POSTGRES_URL ||
  process.env.POSTGRES_URL_NON_POOLING ||
  process.env.POSTGRES_URL ||
  process.env.EMEROTK_DATABASE_URL ||
  process.env.emerotk_DATABASE_URL ||
  process.env.DATABASE_URL;

if (!connectionString) {
  process.exit(0);
}

const needsDefaultSsl =
  !connectionString.includes('sslmode=') &&
  !connectionString.includes('localhost') &&
  !connectionString.includes('127.0.0.1');

const pool = new Pool({
  connectionString,
  ...(needsDefaultSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  max: 2,
  connectionTimeoutMillis: 15000,
});

try {
  // Ensure themes table and magazines.theme_id backfill exist before drizzle-kit push
  await pool.query(`
    CREATE TABLE IF NOT EXISTS "themes" (
      "id" serial PRIMARY KEY NOT NULL,
      "name" text NOT NULL UNIQUE,
      "icon" text NOT NULL,
      "created_at" timestamp DEFAULT now()
    );
  `);

  const magTable = await pool.query(`
    SELECT to_regclass('public.magazines') AS reg;
  `);

  if (magTable.rows[0]?.reg) {
    await pool.query(`
      INSERT INTO "themes" ("name", "icon")
      VALUES ('Viajes y Expediciones', 'Compass')
      ON CONFLICT ("name") DO NOTHING;
    `);

    await pool.query(`
      ALTER TABLE "magazines"
      ADD COLUMN IF NOT EXISTS "theme_id" integer;
    `);

    await pool.query(`
      UPDATE "magazines"
      SET "theme_id" = (SELECT "id" FROM "themes" ORDER BY "id" ASC LIMIT 1)
      WHERE "theme_id" IS NULL;
    `);

    await pool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname = 'magazines_theme_id_themes_id_fk'
        ) THEN
          ALTER TABLE "magazines"
          ADD CONSTRAINT "magazines_theme_id_themes_id_fk"
          FOREIGN KEY ("theme_id") REFERENCES "public"."themes"("id")
          ON DELETE restrict ON UPDATE no action;
        END IF;
      END $$;
    `);

    await pool.query(`
      ALTER TABLE "magazines"
      ALTER COLUMN "theme_id" SET NOT NULL;
    `);
  }
} catch (err) {
  console.warn('Pre-migration warning:', err instanceof Error ? err.message : err);
} finally {
  await pool.end();
}

const drizzleBin = path.resolve(process.cwd(), 'node_modules/.bin/drizzle-kit');
const res = spawnSync(
  drizzleBin,
  ['push', '--force', '--config=src/db/drizzle.config.ts'],
  { stdio: 'inherit' }
);

if (res.status !== 0) {
  console.warn('drizzle-kit push exited with non-zero status:', res.status);
}
