import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { sql } from '@/lib/db';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = parseInt(params.id);
    const body = await req.json();

    if (body.activo !== undefined) {
      const { rows } = await sql`
        UPDATE usuarios SET activo = ${body.activo} WHERE id = ${id} RETURNING id, nombre, email, activo;
      `;
      return NextResponse.json(rows[0]);
    }

    if (body.password) {
      if (body.password.length < 6) {
        return NextResponse.json({ error: 'Mínimo 6 caracteres' }, { status: 400 });
      }
      const hash = await bcrypt.hash(body.password, 12);
      const { rows } = await sql`
        UPDATE usuarios SET password_hash = ${hash} WHERE id = ${id} RETURNING id, nombre, email, activo;
      `;
      return NextResponse.json(rows[0]);
    }

    return NextResponse.json({ error: 'Nada que actualizar' }, { status: 400 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Error al actualizar usuario' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = parseInt(params.id);
    await sql`DELETE FROM usuarios WHERE id = ${id};`;
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Error al eliminar usuario' }, { status: 500 });
  }
}
