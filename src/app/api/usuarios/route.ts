import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { sql, initDB } from '@/lib/db';

export async function GET() {
  try {
    await initDB();
    const { rows } = await sql`
      SELECT id, nombre, email, activo, created_at FROM usuarios ORDER BY created_at ASC;
    `;
    return NextResponse.json(rows);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Error al obtener usuarios' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await initDB();
    const { nombre, email, password } = await req.json();

    if (!nombre || !email || !password) {
      return NextResponse.json({ error: 'Nombre, email y contraseña son requeridos' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: 'La contraseña debe tener al menos 6 caracteres' }, { status: 400 });
    }

    const hash = await bcrypt.hash(password, 12);

    const { rows } = await sql`
      INSERT INTO usuarios (nombre, email, password_hash)
      VALUES (${nombre}, ${email.toLowerCase()}, ${hash})
      RETURNING id, nombre, email, activo, created_at;
    `;
    return NextResponse.json(rows[0], { status: 201 });
  } catch (e: unknown) {
    if ((e as { code?: string }).code === '23505') {
      return NextResponse.json({ error: 'Ya existe un usuario con ese email' }, { status: 409 });
    }
    console.error(e);
    return NextResponse.json({ error: 'Error al crear usuario' }, { status: 500 });
  }
}
