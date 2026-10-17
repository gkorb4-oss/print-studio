import { NextRequest, NextResponse } from 'next/server';
import { sql, initDB } from '@/lib/db';

export async function GET() {
  try {
    await initDB();
    const { rows } = await sql`SELECT * FROM ventas ORDER BY fecha DESC;`;
    return NextResponse.json(rows);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Error al obtener ventas' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await initDB();
    const body = await req.json();
    const { cliente, detalle, precio, estado, fecha } = body;

    if (!cliente) {
      return NextResponse.json({ error: 'El cliente es requerido' }, { status: 400 });
    }

    const fechaFinal = fecha || new Date().toISOString();

    const { rows } = await sql`
      INSERT INTO ventas (cliente, detalle, precio, estado, fecha)
      VALUES (${cliente}, ${detalle ?? ''}, ${precio ?? 0}, ${estado ?? 'proceso'}, ${fechaFinal})
      RETURNING *;
    `;
    return NextResponse.json(rows[0], { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Error al crear venta' }, { status: 500 });
  }
}