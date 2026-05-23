import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = parseInt(params.id);
    const body = await req.json();
    const { estado, cliente, detalle, precio } = body;

    // Actualización parcial: solo los campos enviados
    if (estado !== undefined) {
      const { rows } = await sql`
        UPDATE ventas SET estado = ${estado} WHERE id = ${id} RETURNING *;
      `;
      if (!rows.length) return NextResponse.json({ error: 'No encontrado' }, { status: 404 });
      return NextResponse.json(rows[0]);
    }

    const { rows } = await sql`
      UPDATE ventas
      SET
        cliente = COALESCE(${cliente ?? null}, cliente),
        detalle = COALESCE(${detalle ?? null}, detalle),
        precio  = COALESCE(${precio ?? null}, precio)
      WHERE id = ${id}
      RETURNING *;
    `;
    if (!rows.length) return NextResponse.json({ error: 'No encontrado' }, { status: 404 });
    return NextResponse.json(rows[0]);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Error al actualizar' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = parseInt(params.id);
    await sql`DELETE FROM ventas WHERE id = ${id};`;
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Error al eliminar' }, { status: 500 });
  }
}
