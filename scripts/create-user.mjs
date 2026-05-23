// Script para crear un usuario desde la terminal
// Uso: node scripts/create-user.mjs "Nombre" "email@ejemplo.com" "contraseña"
//
// Requiere tener .env.local con las variables de Vercel Postgres

import { createRequire } from 'module';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const require = createRequire(import.meta.url);

// Cargar .env.local manualmente
try {
  const envPath = resolve(process.cwd(), '.env.local');
  const lines = readFileSync(envPath, 'utf-8').split('\n');
  for (const line of lines) {
    const [key, ...rest] = line.split('=');
    if (key && rest.length) process.env[key.trim()] = rest.join('=').trim().replace(/^"|"$/g, '');
  }
} catch {
  console.log('⚠ No se encontró .env.local, usando variables de entorno del sistema.');
}

const bcrypt = require('bcryptjs');
const { sql }  = require('@vercel/postgres');

const [,, nombre, email, password] = process.argv;

if (!nombre || !email || !password) {
  console.error('Uso: node scripts/create-user.mjs "Nombre" "email@ejemplo.com" "contraseña"');
  process.exit(1);
}
if (password.length < 6) {
  console.error('La contraseña debe tener al menos 6 caracteres.');
  process.exit(1);
}

try {
  // Crear tabla si no existe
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

  const hash = await bcrypt.hash(password, 12);
  const { rows } = await sql`
    INSERT INTO usuarios (nombre, email, password_hash)
    VALUES (${nombre}, ${email.toLowerCase()}, ${hash})
    RETURNING id, nombre, email;
  `;

  console.log('✅ Usuario creado exitosamente:');
  console.log(`   ID:    ${rows[0].id}`);
  console.log(`   Nombre: ${rows[0].nombre}`);
  console.log(`   Email:  ${rows[0].email}`);
  process.exit(0);
} catch (e) {
  if (e.code === '23505') {
    console.error('❌ Ya existe un usuario con ese email.');
  } else {
    console.error('❌ Error:', e.message);
  }
  process.exit(1);
}
