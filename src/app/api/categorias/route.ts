import { NextRequest, NextResponse } from 'next/server';
import { sql, initDB } from '@/lib/db';

export async function GET() {
  try {
    await initDB();
    const { rows } = await sql`SELECT * FROM categorias_catalogo ORDER BY nombre ASC;`;
    return NextResponse.json(rows);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Error al obtener categorías' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await initDB();
    const { nombre } = await req.json();
    if (!nombre?.trim()) return NextResponse.json({ error: 'Nombre requerido' }, { status: 400 });
    const { rows } = await sql`
      INSERT INTO categorias_catalogo (nombre)
      VALUES (${nombre.trim().toLowerCase()})
      ON CONFLICT (nombre) DO NOTHING
      RETURNING *;
    `;
    return NextResponse.json(rows[0] ?? {}, { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Error al crear categoría' }, { status: 500 });
  }
}
