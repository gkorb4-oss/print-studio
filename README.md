# Print Studio — Gestión 3D

App de gestión para emprendimientos de impresión 3D: cotizador, ventas y gastos.

## Stack

- **Next.js 14** (App Router)
- **Vercel Postgres** (base de datos)
- **TypeScript**

---

## Deploy en Vercel (paso a paso)

### 1. Subir el código a GitHub

```bash
# Desde la carpeta del proyecto
git init
git add .
git commit -m "inicial: print studio app"

# Crear repositorio en github.com y luego:
git remote add origin https://github.com/TU_USUARIO/print-studio.git
git push -u origin main
```

### 2. Crear el proyecto en Vercel

1. Entrá a [vercel.com](https://vercel.com) e iniciá sesión
2. Click en **"Add New Project"**
3. Importá el repositorio de GitHub que creaste
4. Vercel detecta Next.js automáticamente — no necesitás cambiar nada
5. Click en **"Deploy"**

### 3. Crear la base de datos Vercel Postgres

1. En el dashboard de tu proyecto en Vercel, andá a la pestaña **"Storage"**
2. Click en **"Create Database"** → elegí **Postgres**
3. Dale un nombre (ej: `print-studio-db`) y elegí la región más cercana (ej: `South America - GRU`)
4. Click en **"Create"**
5. En la pantalla siguiente, click en **"Connect Project"** → seleccioná tu proyecto → **"Connect"**

Esto agrega automáticamente las variables de entorno `POSTGRES_URL`, `POSTGRES_USER`, etc. a tu proyecto.

### 4. Redeployar

1. Andá a la pestaña **"Deployments"** de tu proyecto
2. Click en los tres puntos del último deployment → **"Redeploy"**
3. ¡Listo! Las tablas se crean automáticamente la primera vez que entrás a la app.

---

## Desarrollo local

### Requisitos

- Node.js 18+
- npm o pnpm

### Instalación

```bash
npm install
```

### Variables de entorno locales

Creá un archivo `.env.local` en la raíz del proyecto con las credenciales de tu base de datos Postgres de Vercel.
Podés copiarlas desde el dashboard de Vercel → Storage → tu DB → pestaña `.env.local`.

```env
POSTGRES_URL="..."
POSTGRES_PRISMA_URL="..."
POSTGRES_URL_NO_SSL="..."
POSTGRES_URL_NON_POOLING="..."
POSTGRES_USER="..."
POSTGRES_HOST="..."
POSTGRES_PASSWORD="..."
POSTGRES_DATABASE="..."
```

### Correr en local

```bash
npm run dev
```

Abrí [http://localhost:3000](http://localhost:3000).

---

## API Routes

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/ventas` | Listar todas las ventas |
| POST | `/api/ventas` | Crear venta |
| PATCH | `/api/ventas/[id]` | Actualizar estado o datos |
| DELETE | `/api/ventas/[id]` | Eliminar venta |
| GET | `/api/gastos` | Listar todos los gastos |
| POST | `/api/gastos` | Crear gasto |
| DELETE | `/api/gastos/[id]` | Eliminar gasto |
| GET | `/api/config` | Obtener configuración |
| PUT | `/api/config` | Guardar configuración |

---

## Estructura del proyecto

```
print-studio/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── ventas/
│   │   │   │   ├── route.ts          # GET, POST
│   │   │   │   └── [id]/route.ts     # PATCH, DELETE
│   │   │   ├── gastos/
│   │   │   │   ├── route.ts          # GET, POST
│   │   │   │   └── [id]/route.ts     # DELETE
│   │   │   └── config/
│   │   │       └── route.ts          # GET, PUT
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx                  # UI principal
│   └── lib/
│       └── db.ts                     # Conexión Postgres + init tablas
├── next.config.js
├── package.json
└── tsconfig.json
```
