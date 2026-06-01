import { sql } from '@vercel/postgres';

export { sql };

export async function initDB() {
  await sql`
    CREATE TABLE IF NOT EXISTS usuarios (
      id            SERIAL PRIMARY KEY,
      nombre        TEXT NOT NULL,
      email         TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      activo        BOOLEAN NOT NULL DEFAULT TRUE,
      created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS ventas (
      id        SERIAL PRIMARY KEY,
      cliente   TEXT NOT NULL,
      detalle   TEXT,
      precio    NUMERIC(12,2) NOT NULL DEFAULT 0,
      estado    TEXT NOT NULL DEFAULT 'proceso',
      fecha     TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS gastos (
      id          SERIAL PRIMARY KEY,
      descripcion TEXT NOT NULL,
      categoria   TEXT NOT NULL DEFAULT 'otro',
      monto       NUMERIC(12,2) NOT NULL DEFAULT 0,
      fecha       DATE NOT NULL DEFAULT CURRENT_DATE
    );
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS configuracion (
      id              INT PRIMARY KEY DEFAULT 1,
      fil_kg          NUMERIC(12,4) NOT NULL DEFAULT 0,
      watts           NUMERIC(10,2) NOT NULL DEFAULT 0,
      kwh             NUMERIC(12,4) NOT NULL DEFAULT 0,
      costo_imp       NUMERIC(12,2) NOT NULL DEFAULT 0,
      vida_util       NUMERIC(10,2) NOT NULL DEFAULT 2000,
      amort_directa   NUMERIC(12,4) NOT NULL DEFAULT 0,
      desc1           NUMERIC(5,2)  NOT NULL DEFAULT 10,
      desc2           NUMERIC(5,2)  NOT NULL DEFAULT 15,
      updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `;

  await sql`
    ALTER TABLE configuracion ADD COLUMN IF NOT EXISTS desc1 NUMERIC(5,2) NOT NULL DEFAULT 10;
  `;
  await sql`
    ALTER TABLE configuracion ADD COLUMN IF NOT EXISTS desc2 NUMERIC(5,2) NOT NULL DEFAULT 15;
  `;

  await sql`
    INSERT INTO configuracion (id) VALUES (1)
    ON CONFLICT (id) DO NOTHING;
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS catalogo (
      id         SERIAL PRIMARY KEY,
      nombre     TEXT NOT NULL,
      categoria  TEXT NOT NULL DEFAULT 'otras',
      gramos     NUMERIC(10,2) NOT NULL DEFAULT 0,
      tiempo     NUMERIC(10,2) NOT NULL DEFAULT 0,
      costo      NUMERIC(12,2) NOT NULL DEFAULT 0,
      precio     NUMERIC(12,2) NOT NULL DEFAULT 0,
      notas      TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS categorias_catalogo (
      id         SERIAL PRIMARY KEY,
      nombre     TEXT NOT NULL UNIQUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `;
}
