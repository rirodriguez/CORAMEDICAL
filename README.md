# Puente WhatsApp por QR · CoraSys

Mantiene el WhatsApp de la tienda vinculado (como WhatsApp Web) y pasa los mensajes a CoraSys.

## Instalar en Railway
1. Crea una cuenta en https://railway.app y un proyecto nuevo → "Deploy from GitHub repo" (sube esta carpeta a un repo) o "Empty service" → arrastra esta carpeta.
2. En el servicio → **Volumes** → agrega un volumen montado en `/data` (guarda la sesión; sin él habría que escanear el QR en cada reinicio).
3. En **Variables**:
   - `API_KEY` = la misma clave guardada en CoraSys como `WA_GATEWAY_API_KEY`.
   - `CORASYS_WEBHOOK_URL` = `https://corasys.lovable.app/api/public/whatsapp-qr`
4. **Settings → Networking → Generate Domain**. Copia esa dirección (ej. `https://xxx.up.railway.app`) y guárdala en CoraSys como `WA_GATEWAY_URL`.
5. En CoraSys → Configuración → WhatsApp aparece el QR. Celular → Ajustes → Dispositivos vinculados → Vincular.

## Reglas
- El bot solo responde; nunca escribe primero.
- Si alguien escribe desde el celular a un cliente, el bot se calla 2 horas en ese chat.
- Grupos, estados y canales se ignoran.

## Recuperación y diagnóstico
- Cada 30 segundos se comprueba la recepción. Si estando conectado no llegan eventos durante 5 minutos, se renueva la conexión conservando la sesión. También puede ocurrir en un período sin clientes: la falta de eventos es una sospecha, no prueba de avería. Nunca se renueva mientras espera un QR, ni más de una vez cada 5 minutos.
- `/status`, protegido por la misma clave, incluye `salud`: último evento, último mensaje aceptado, última entrega exitosa a CoraSys, estado del último intento y contadores de descartes y reconexiones. Un 200 confirma recepción HTTP, no garantiza respuesta del robot ni entrega al teléfono.
- Cada intento de entrega vence a los 20 segundos; los errores transitorios conservan los cuatro intentos con espera progresiva. Los rechazos 4xx se registran y no se repiten.
- Los mensajes de más de 3 minutos siguen descartándose: no se garantiza recuperar mensajes atrasados mediante un reinicio.
- Para activar estos cambios hay que volver a desplegar **toda esta carpeta** en Railway, incluyendo `health.mjs`; publicar CoraSys no actualiza el puente. Mantener las variables y el volumen `/data`, sin borrar la sesión. Tras desplegar, comprobar que `/status` incluye `salud` y enviar un mensaje nuevo desde otro teléfono.
- Pruebas locales sin WhatsApp ni credenciales: desde esta carpeta ejecutar `node --test health.test.mjs` (seis comprobaciones de recuperación, diagnóstico y entregas).

Aviso: Meta no permite oficialmente clientes no oficiales; existe riesgo de suspensión del número.
