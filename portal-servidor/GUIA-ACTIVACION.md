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

El formulario tiene un paso de **pago** (costo fijo B/. 100.00): le muestra al cliente los datos de la cuenta de Banco General y el número de Yappy, y le pide adjuntar el comprobante de pago antes de poder enviar la solicitud. También pide su número de WhatsApp, para poder devolverle la certificación por ese medio al final.

Cuando un cliente envía su solicitud, el sistema:

1. **Genera automáticamente un borrador en Word (.docx) de la certificación**, con el texto exacto de la carta que usa Fernando (logo, líneas rojas de encabezado y pie, cita la Ley 280, su cédula, su licencia idoneidad, etc.), llenando los datos del cliente (nombre, documento, monto, procedencia, finalidad, destinatario, fecha).
2. Envía ese Word **adjunto al correo que llega a `admin@cgipartners-pa.com`**, junto con todos los datos de la solicitud (incluido su WhatsApp), el comprobante de pago guardado en la carpeta de Drive, y un **enlace para enviarle la certificación ya firmada al cliente** (ver abajo).
3. Al cliente le llega una confirmación a su propio correo, avisándole que su solicitud está en revisión.

**Cómo revisar, firmar y enviar la certificación al cliente:**

1. Revise en el correo los datos de la solicitud y el comprobante de pago (en la carpeta de Drive).
2. Descargue el Word adjunto (el borrador), ábralo y corríjalo si hace falta, y fírmelo (puede convertirlo a PDF con la herramienta de firma digital que ya usa: DocuSign, Adobe Sign u otra).
3. Haga clic en el enlace **"enviar-certificacion.html?ref=...&token=..."** que viene al final de ese mismo correo. Ahí suba el PDF ya firmado y presione "Enviar al cliente": el sistema se lo envía por correo automáticamente, y le deja listo un botón para abrir WhatsApp con el mensaje ya escrito — solo falta que usted adjunte ahí mismo el mismo PDF (ese paso de WhatsApp sí es manual, porque WhatsApp no permite adjuntar archivos automáticamente desde un enlace).

El único paso que sigue totalmente manual es la firma (porque usted firma con su propia herramienta, fuera de este sistema) y la validación del pago (usted decide, viendo el comprobante, si está correcto antes de enviar).

## Si alguna vez necesitas revisarlo o cambiarlo

Vuelve a **script.google.com**, abre el proyecto "CGI Partners - Servidor del sitio". Si cambias el código, recuerda volver a implementarlo: **Implementar → Administrar implementaciones → ✏️ (editar) → Nueva versión → Implementar**, para que el cambio quede activo (la URL no cambia).
