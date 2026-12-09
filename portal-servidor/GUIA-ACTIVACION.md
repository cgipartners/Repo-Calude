# Cómo activar el envío automático del sitio web

Esto conecta dos cosas del sitio que hoy están "en espera":
- El formulario **"Solicitar propuesta"**.
- El **Portal de clientes** (subir documentos contables).

No necesitas saber programar. Son copiar y pegar, y tardas unos 10 minutos.
**Hazlo con la cuenta `admin@cgipartners-pa.com`** (para que los correos salgan desde ahí y los documentos se guarden en el Drive de la empresa, no en una cuenta personal).

## Paso 1: Crear el proyecto

1. Entra a **script.google.com** (con la cuenta `admin@cgipartners-pa.com`).
2. Haz clic en **"Nuevo proyecto"**.
3. Arriba a la izquierda, donde dice "Proyecto sin título", cámbialo por **"CGI Partners - Servidor del sitio"**.

## Paso 2: Pegar el código

1. Verás un archivo llamado `Código.gs` con un poco de código de ejemplo adentro.
2. Borra todo lo que hay ahí.
3. Abre el archivo **`Codigo.gs`** que está junto a esta guía (en la misma carpeta `portal-servidor/`), copia **todo** su contenido, y pégalo en su lugar.
4. Guarda con el ícono del disquete (o `Ctrl+S` / `Cmd+S`).

## Paso 3: Publicar como aplicación web

1. Arriba a la derecha, haz clic en el botón azul **"Implementar"** → **"Nueva implementación"**.
2. Junto a "Seleccionar tipo", haz clic en el ícono del engranaje ⚙️ y elige **"Aplicación web"**.
3. Completa así:
   - **Descripción**: (opcional) "Servidor del sitio web"
   - **Ejecutar como**: **Yo** (tu cuenta, `admin@cgipartners-pa.com`)
   - **Quién tiene acceso**: **Cualquier usuario**
4. Haz clic en **"Implementar"**.
5. Google te va a pedir autorización (porque el script va a poder enviar correos y guardar archivos en tu Drive). Haz clic en **"Autorizar acceso"**, elige tu cuenta, y si aparece una pantalla de advertencia ("Google no verificó esta app"), haz clic en **"Avanzado"** → **"Ir a CGI Partners - Servidor del sitio (no seguro)"**. Es normal — es tu propio script, solo que Google no lo revisó manualmente porque es de uso privado.
6. Al terminar, te va a mostrar una **URL que termina en `/exec`**. Cópiala completa.

## Paso 4: Dármela para terminar la conexión

Pégame esa URL (la que termina en `/exec`) aquí en el chat. Yo la coloco en el sitio web y hago el último ajuste.

## Qué hace este servidor (para tu tranquilidad)

- Cuando alguien llena el formulario de "Solicitar propuesta", te llega un correo a `admin@cgipartners-pa.com` (y a `fcota@cgipartners-pa.com` si la solicitud va dirigida a Fernando) con todos los datos, y un número de referencia (ej. `SOL-2026-0001`).
- Cuando un cliente sube documentos por el portal, los archivos se guardan organizados en una carpeta de Google Drive llamada **"CGI Partners - Portal de clientes"** (se crea sola la primera vez), dentro de una subcarpeta por cada envío (ej. `DOC-2026-0001 - Comercial Las Palmas, S.A. - Noviembre 2026`), separados por categoría (Bancos, Ingresos, Egresos, Documentación adicional). Cuando el cliente termina de subir (aunque algún archivo haya fallado y decida continuar sin él), te llega un correo de aviso con el resumen y el enlace a la carpeta.
- Todo el código vive en tu propia cuenta de Google — nadie más tiene acceso.

## Certificaciones de ingresos

El sitio tiene un tercer formulario, el de **"Certificar mis ingresos"**, que vive en una página aparte: `certificacion-ingresos.html`. Ya está conectado a este mismo servidor (usa las mismas 3 acciones `iniciar`/`subir`/`finalizar`, identificadas internamente con `tipo:"certificacion"`).

Cuando un cliente envía su solicitud, el sistema:

1. **Genera automáticamente un borrador en PDF de la certificación**, con el texto exacto de la carta que usa Fernando (cita la Ley 280, su cédula, su licencia idoneidad, etc.), llenando los datos del cliente (nombre, documento, monto, procedencia, finalidad, destinatario, fecha).
2. Envía ese PDF **adjunto al correo que llega a `admin@cgipartners-pa.com`**, junto con todos los datos de la solicitud y el enlace a la carpeta de Drive (donde también queda guardada una copia).
3. Al cliente le llega una confirmación a su propio correo, avisándole que su solicitud está en revisión.

**Lo que sigue siendo manual, a propósito, porque todavía no me has dicho cómo prefieres hacerlo:**
- El PDF que llega es un **borrador sin firma**. Fernando lo descarga, lo revisa, lo firma como lo hace normalmente (a mano y escaneado, con una herramienta de firma digital, etc.) y se lo envía al cliente por correo o WhatsApp — eso queda fuera del sistema por ahora.
- El envío al cliente **no está condicionado a ningún aviso de pago dentro del sistema**: el control de que el pago ya se recibió antes de enviar la certificación firmada sigue siendo una decisión manual de Fernando.

Si en algún momento quieres automatizar alguna de esas dos partes (por ejemplo, que el sistema pegue una imagen de la firma automáticamente, o que haya un botón de "ya pagó, enviar al cliente" en el correo), dímelo y lo construimos — pero hay que decidir bien cómo, porque es la parte más sensible del proceso con los clientes.

## Si alguna vez necesitas revisarlo o cambiarlo

Vuelve a **script.google.com**, abre el proyecto "CGI Partners - Servidor del sitio". Si cambias el código, recuerda volver a implementarlo: **Implementar → Administrar implementaciones → ✏️ (editar) → Nueva versión → Implementar**, para que el cambio quede activo (la URL no cambia).
