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
    const fil_kg        = parseFloat(body.fil_kg)        || 0;
    const watts         = parseFloat(body.watts)         || 0;
    const kwh           = parseFloat(body.kwh)           || 0;
    const costo_imp     = parseFloat(body.costo_imp)     || 0;
    const vida_util     = parseFloat(body.vida_util)     || 2000;
    const amort_directa = parseFloat(body.amort_directa) || 0;

    const { rows } = await sql`
      INSERT INTO configuracion (id, fil_kg, watts, kwh, costo_imp, vida_util, amort_directa)
      VALUES (1, ${fil_kg}, ${watts}, ${kwh}, ${costo_imp}, ${vida_util}, ${amort_directa})
      ON CONFLICT (id) DO UPDATE SET
        fil_kg        = EXCLUDED.fil_kg,
        watts         = EXCLUDED.watts,
        kwh           = EXCLUDED.kwh,
        costo_imp     = EXCLUDED.costo_imp,
        vida_util     = EXCLUDED.vida_util,
        amort_directa = EXCLUDED.amort_directa,
        updated_at    = NOW()
      RETURNING *;
    `;
    return NextResponse.json(rows[0]);
  } catch (e) {
    console.error('Error guardando config:', e);
    return NextResponse.json({ error: 'Error al guardar configuración' }, { status: 500 });
  }
}

export async function PUT(req) {
  const body = await req.json()

  return Response.json({
    success: true
  })
}
