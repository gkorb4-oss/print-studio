import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = parseInt(params.id);
    const body = await req.json();
    const { nombre, categoria, gramos, tiempo, costo, precio, notas } = body;
    const { rows } = await sql`
      UPDATE catalogo SET
        nombre    = ${nombre},
        categoria = ${categoria},
        gramos    = ${gramos},
        tiempo    = ${tiempo},
        costo     = ${costo},
        precio    = ${precio},
        notas     = ${notas ?? ''}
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
    await sql`DELETE FROM catalogo WHERE id = ${id};`;
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Error al eliminar' }, { status: 500 });
  }
}
