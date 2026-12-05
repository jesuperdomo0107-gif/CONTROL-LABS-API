# ControlLabs API

API REST (Express 5 + TypeScript + Prisma + PostgreSQL) con autenticación JWT y permisos por rol (RBAC).

## Requisitos
- Node.js 20 o superior (LTS) y npm
- PostgreSQL 14 o superior con `psql` disponible en la terminal

## Puesta en marcha (PowerShell, desde la raíz del proyecto)

```powershell
# 1. Dependencias (versiones bloqueadas en package-lock.json)
npm ci

# 2. Base de datos (solo la primera vez)
psql -U postgres -c "CREATE DATABASE controllabs;"
psql -U postgres -d controllabs -f .\bd.sql
#    Si la base YA existía de antes (sin la columna password_hash):
#    npx prisma db execute --schema prisma/schema.prisma --file prisma/patches/add_user_password_hash.sql

# 3. Variables de entorno
Copy-Item .env.example .env
#    Edita .env: PGPASSWORD y JWT_SECRET. Para generar el secreto:
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"

# 4. Cliente Prisma y compilación
npx prisma validate
npm run db:generate
npm run build

# 5. Contraseñas de prueba (la semilla no trae contraseñas; se pide sin mostrarse)
npm run user:set-password -- guarda.seguridad@sena.edu.co
npm run user:set-password -- instructor.ti@sena.edu.co
npm run user:set-password -- admin.sena@sena.edu.co

# 6. Arrancar
npm run dev
```

Debe aparecer `Servidor ControlLabs corriendo en http://localhost:5000`.

## Matriz de permisos

| Acción | INSTRUCTOR | GUARDA | ADMIN |
|---|---|---|---|
| Crear préstamo (`POST /loans`) | No | Sí (queda ligado al guarda del token) | No |
| Buscar (`GET /loans/search`) / ver (`GET /loans/:id`) | Solo los asignados | Solo los que generó | Todos |
| Aceptar (`PUT /loans/:id/accept`) | Sí, solo los asignados a él | No | No |

## Endpoints
- `GET  /api/v1/health` (público)
- `POST /api/v1/auth/login` (público) · `GET /api/v1/auth/me` (token)
- `POST /api/v1/loans` · `GET /api/v1/loans/search?roomId=` · `GET /api/v1/loans/:id` · `PUT /api/v1/loans/:id/accept` (todos con token Bearer)

## Prueba rápida (PowerShell)

```powershell
$g = Invoke-RestMethod http://localhost:5000/api/v1/auth/login -Method Post -ContentType 'application/json' `
  -Body (@{ email='guarda.seguridad@sena.edu.co'; password='<contraseña>' } | ConvertTo-Json)
$gh = @{ Authorization = "Bearer $($g.data.accessToken)" }

# Ids reales: SELECT id, nombre FROM rooms LIMIT 3;  SELECT id, email FROM users;
$loan = Invoke-RestMethod http://localhost:5000/api/v1/loans -Method Post -Headers $gh -ContentType 'application/json' `
  -Body (@{ roomId='<UUID_SALA>'; instructorId='<UUID_INSTRUCTOR>'; numeroPc=12 } | ConvertTo-Json)

$i = Invoke-RestMethod http://localhost:5000/api/v1/auth/login -Method Post -ContentType 'application/json' `
  -Body (@{ email='instructor.ti@sena.edu.co'; password='<contraseña>' } | ConvertTo-Json)
$ih = @{ Authorization = "Bearer $($i.data.accessToken)" }
Invoke-RestMethod "http://localhost:5000/api/v1/loans/$($loan.data.id)/accept" -Method Put -Headers $ih
```

Resultados esperados: sin token → 401; guarda intentando aceptar → 403; otro instructor aceptando → 403; instructor asignado → 200; segunda aceptación → 409.

## Problemas comunes
| Señal | Solución |
|---|---|
| Falta `JWT_SECRET` / "al menos 32 bytes" | Defínelo en `.env` y reinicia `npm run dev`. |
| `passwordHash` no existe en TypeScript | `npm run db:generate` |
| Login siempre da "credenciales incorrectas" | La cuenta debe estar activa y tener hash: ejecuta `npm run user:set-password`. |
| `P3005` con migraciones | No uses `migrate`; esta base nace de `bd.sql`. Usa el parche SQL. |
| Falla `CREATE EXTENSION pgcrypto` | Pide a un administrador de PostgreSQL habilitar la extensión. |

Producción: HTTPS, un `JWT_SECRET` distinto por entorno, CORS restringido y plan de renovación/revocación de tokens (un JWT sigue válido hasta expirar, 15 min).
