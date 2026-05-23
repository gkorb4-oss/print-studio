import { NextRequest, NextResponse } from 'next/server';
import { sql, initDB } from '@/lib/db';

export async function GET() {
  try {
    await initDB();
    const { rows } = await sql`SELECT * FROM configuracion WHERE id = 1;`;
    return NextResponse.json(rows[0] ?? {});
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Error al obtener configuración' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    await initDB();
    const body = await req.json();
    const { fil_kg, watts, kwh, costo_imp, vida_util, amort_directa } = body;

    const { rows } = await sql`
      UPDATE configuracion SET
        fil_kg        = ${fil_kg        ?? 0},
        watts         = ${watts         ?? 0},
        kwh           = ${kwh           ?? 0},
        costo_imp     = ${costo_imp     ?? 0},
        vida_util     = ${vida_util     ?? 2000},
        amort_directa = ${amort_directa ?? 0},
        updated_at    = NOW()
      WHERE id = 1
      RETURNING *;
    `;
    return NextResponse.json(rows[0]);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Error al guardar configuración' }, { status: 500 });
  }
}
