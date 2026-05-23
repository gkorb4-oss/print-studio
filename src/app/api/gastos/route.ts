import { NextRequest, NextResponse } from 'next/server';
import { sql, initDB } from '@/lib/db';

export async function GET() {
  try {
    await initDB();
    const { rows } = await sql`
      SELECT * FROM gastos ORDER BY fecha DESC, id DESC;
    `;
    return NextResponse.json(rows);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Error al obtener gastos' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await initDB();
    const body = await req.json();
    const { descripcion, categoria, monto, fecha } = body;

    if (!descripcion) {
      return NextResponse.json({ error: 'La descripción es requerida' }, { status: 400 });
    }
    if (!monto || monto <= 0) {
      return NextResponse.json({ error: 'El monto debe ser mayor a 0' }, { status: 400 });
    }

    const fechaFinal = fecha || new Date().toISOString().split('T')[0];

    const { rows } = await sql`
      INSERT INTO gastos (descripcion, categoria, monto, fecha)
      VALUES (${descripcion}, ${categoria ?? 'otro'}, ${monto}, ${fechaFinal})
      RETURNING *;
    `;
    return NextResponse.json(rows[0], { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Error al crear gasto' }, { status: 500 });
  }
}
