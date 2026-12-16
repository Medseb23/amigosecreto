# 🎁 Amigo Secreto

Sorteo de amigo secreto **de verdad secreto**: el sorteo se hace en el servidor y cada asignación queda cifrada.
Nadie ve el resultado completo, ni siquiera quien organiza. Cada persona recibe un link personal (por WhatsApp)
donde ve a quién le regala y puede dejar su lista de deseos.

## Qué hace
- **Grupo**: nombre, presupuesto, fecha, lugar y mensaje para todos.
- **Reglas**: `Ana = Pedro` (pareja, no se regalan entre sí) y `Ana > Pedro` (solo Ana no le regala a Pedro).
  Opción **una sola cadena** (A→B→C→…→A). Si las reglas hacen imposible el sorteo, avisa al guardar.
- **Admin ciego**: el panel muestra links y estado (quién ya lo abrió, quién tiene lista de deseos), nunca el resultado.
  Enviar por WhatsApp, copiar, regenerar el link de una persona, deshacer el sorteo y cambiar el link de admin.
- **Revelación**: regalo que se abre con un toque, confeti, datos del evento, lista de deseos de quien te tocó y la tuya.
- **Aviso de mirones**: si un link se abrió antes en otro dispositivo, la persona lo ve al entrar.

## Seguridad
- El token va después de `#` en el link: el navegador no lo envía en la URL (ni queda en logs); viaja en un header.
- Los tokens son firmas HMAC con `APP_SECRET` y no se guardan en la base. Regenerar un link invalida el anterior.
- Cada asignación se guarda cifrada con AES-256-GCM (clave derivada de `APP_SECRET`, ligada a la fila del participante):
  con acceso solo a la base de datos no se puede saber quién le regala a quién.
- Límite: quien organiza tiene todos los links y podría abrir el de otra persona; por eso existe el aviso.

## Desarrollo
```bash
npm install
echo "APP_SECRET=$(openssl rand -base64 36)" > .env.local
npm run dev     # sin DATABASE_URL usa PGlite (Postgres embebido) en .pglite/
npm test        # pruebas del algoritmo del sorteo
```

## Despliegue en Vercel
1. Importa el repo en Vercel y agrega la variable `APP_SECRET` (32+ caracteres aleatorios).
   **No la cambies después de sortear**: los links y el sorteo dependen de ella.
2. Storage → crea una base **Neon Postgres** y conéctala al proyecto (define `DATABASE_URL`). Redeploy.
3. Las tablas se crean solas en la primera visita.
