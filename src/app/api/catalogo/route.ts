import { NextRequest, NextResponse } from 'next/server';
import { sql, initDB } from '@/lib/db';

export async function GET() {
  try {
    await initDB();
    const { rows } = await sql`SELECT * FROM catalogo ORDER BY categoria ASC, nombre ASC;`;
    return NextResponse.json(rows);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Error al obtener catálogo' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await initDB();
    const body = await req.json();
    const { nombre, categoria, gramos, tiempo, costo, precio, notas } = body;
    if (!nombre) return NextResponse.json({ error: 'El nombre es requerido' }, { status: 400 });
    const { rows } = await sql`
      INSERT INTO catalogo (nombre, categoria, gramos, tiempo, costo, precio, notas)
      VALUES (${nombre}, ${categoria ?? 'otras'}, ${gramos ?? 0}, ${tiempo ?? 0}, ${costo ?? 0}, ${precio ?? 0}, ${notas ?? ''})
      RETURNING *;
    `;
    return NextResponse.json(rows[0], { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Error al crear producto' }, { status: 500 });
  }
}
