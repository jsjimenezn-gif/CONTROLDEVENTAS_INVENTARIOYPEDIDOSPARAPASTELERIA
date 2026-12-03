# Servicio de WhatsApp (no oficial)

Conecta el WhatsApp del negocio con la pantalla **Chats** del panel: los mensajes de los
clientes aparecen en el panel y se pueden responder desde ahí.

> ⚠️ Usa [Baileys](https://github.com/WhiskeySockets/Baileys), una conexión **no oficial**
> (funciona como un WhatsApp Web más). WhatsApp puede suspender números que usan clientes
> no oficiales. Úsalo con conversaciones normales con clientes, sin envíos masivos ni spam.
> La alternativa oficial es la WhatsApp Business Platform (Cloud API) de Meta.

## Cómo funciona

```mermaid
flowchart LR
  C[Cliente en WhatsApp] <--> WA[Servidores de WhatsApp]
  WA <--> S[Este servicio<br/>Node + Baileys]
  S -->|service_role| DB[(Supabase<br/>wa_chats, wa_mensajes)]
  DB -->|tiempo real| P[Panel: pantalla Chats]
  P -->|mensaje 'pendiente'| DB
```

El panel nunca habla con WhatsApp: deja los mensajes en Supabase como `pendiente` y este
servicio los envía. Así la clave secreta y la sesión de WhatsApp quedan solo en este servicio.

## Puesta en marcha

1. Ejecutar `db/migrations/012_whatsapp_chats.sql` en el SQL Editor de Supabase.
2. Requiere Node.js 20.6 o superior.
3. ```bash
   cd whatsapp
   npm install
   cp .env.example .env   # y completar SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY
   npm start
   ```
4. Abrir el panel en **Chats**: aparece un código QR. En el celular del negocio:
   WhatsApp → Dispositivos vinculados → Vincular un dispositivo, y escanearlo.

El celular sigue funcionando normal: los mensajes se ven en los dos lados.

## Notas

- El servicio debe estar **encendido** para recibir y enviar. Si se apaga, al volver se
  envían los mensajes que quedaron pendientes; los mensajes que llegaron mientras estaba
  apagado pueden no aparecer en el panel (sí en el celular).
- Se guardan solo chats individuales (no grupos). Fotos, audios y documentos aparecen
  como `[Imagen]`, `[Audio]`, etc.; para verlos, abrir el celular.
- La carpeta `sesion/` equivale a tener la cuenta abierta: no compartirla ni subirla.
  Para desvincular: en el celular, Dispositivos vinculados → cerrar sesión, y borrar `sesion/`.
- Para dejarlo siempre encendido se puede usar un VPS o una PC del local con `pm2`
  (Netlify no sirve porque solo aloja páginas estáticas).
