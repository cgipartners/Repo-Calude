/**
 * CGI Partners — servidor del sitio web (Google Apps Script).
 * Atiende desde cgipartners-pa.com:
 *   1) El formulario "Solicitar propuesta" (accion: "propuesta").
 *   2) El portal de clientes para subir documentos contables
 *      (accion: "iniciar" / "subir" / "finalizar").
 *   3) Certificaciones de ingresos, en certificacion-ingresos.html
 *      (mismas 3 acciones, distinguidas por el campo "tipo":"certificacion").
 *      Esa página también necesita assets/config.js, assets/favicon.png,
 *      assets/emblema-color.png y assets/contacto-flotante.js (ya incluidos
 *      en el sitio) — no depende de este servidor, pero no carga sin ellos.
 *
 * No requiere ninguna configuración adicional: la primera vez que recibe un
 * archivo, crea automáticamente una carpeta en Google Drive llamada
 * "CGI Partners - Portal de clientes" y guarda ahí todo, organizado por
 * solicitud.
 *
 * Ver GUIA-ACTIVACION.md en esta misma carpeta para los pasos de instalación.
 */

/**
 * Ejecute ESTA función una sola vez, a mano, desde el editor (▶ Ejecutar,
 * eligiéndola en el menú desplegable de arriba) cada vez que este archivo
 * use un servicio nuevo de Google (como DocumentApp, para generar el PDF
 * de las certificaciones). Al "Implementar → Nueva versión" Google no
 * siempre vuelve a pedir el permiso de ese servicio nuevo; ejecutar esta
 * función fuerza la pantalla de autorización para que no falle en
 * silencio la primera vez que un cliente envíe una solicitud.
 */
function _autorizarPermisos() {
  const doc = DocumentApp.create("CGI Partners - prueba de permisos (se puede borrar)");
  DriveApp.getFileById(doc.getId()).setTrashed(true);
}

const CORREO_GENERAL = "admin@cgipartners-pa.com";

// Debe coincidir con los "id" de CONTACTO.socios en index.html.
const SOCIOS = {
  fernando: { nombre: "Fernando Alberto Cota García", email: "fcota@cgipartners-pa.com" },
  liliana:  { nombre: "Liliana Gómez Sánchez",        email: "" } // sin correo propio por ahora
};

// Debe coincidir con PORTAL_CONFIG en index.html (portal de documentos contables).
const LIMITE_MB_ARCHIVO = 15;
const LIMITE_ARCHIVOS   = 40;
const LIMITE_MB_ENVIO   = 250;

// Debe coincidir con MAX_MB / MAX_ARCHIVOS / MAX_MB_TOTAL en certificacion-ingresos.html.
const CERT_LIMITE_MB_ARCHIVO = 15;
const CERT_LIMITE_ARCHIVOS   = 15;
const CERT_LIMITE_MB_ENVIO   = 60;

// Debe coincidir con CATS en index.html y con las categorías usadas en certificacion-ingresos.html.
const CATEGORIAS = {
  bancos:    "A. Documentación bancaria",
  ingresos:  "B. Ingresos",
  egresos:   "C. Egresos",
  adicional: "D. Documentación adicional",
  identidad: "Documento de identidad",
  soporte:   "Documentos de ingresos",
  pago:      "Comprobante de pago"
};

// Costo fijo de la certificación de ingresos.
const CERT_COSTO = "B/. 100.00";

// Para armar el enlace que Fernando usa para enviarle al cliente la certificación ya firmada.
const SITIO_URL = "https://cgipartners-pa.com/";

const MB = 1048576;

// Para armar "a los nueve (9) días del mes de diciembre de 2026" en el certificado.
const MESES_ES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS_LETRAS_ES = ["", "primero", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez",
  "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve", "veinte",
  "veintiuno", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete", "veintiocho", "veintinueve", "treinta", "treinta y uno"];

function doPost(e) {
  let datos;
  try {
    datos = JSON.parse(e.postData.contents);
  } catch (err) {
    return salida({ ok: false, error: "Solicitud inválida." });
  }

  try {
    switch (datos.accion) {
      case "propuesta":
        return salida(manejarPropuesta(datos));
      case "iniciar":
        return salida(manejarIniciar(datos));
      case "subir":
        return salida(manejarSubir(datos));
      case "finalizar":
        return salida(manejarFinalizar(datos));
      case "enviarFirmada":
        return salida(manejarEnviarFirmada(datos));
      default:
        return salida({ ok: false, error: "Acción no reconocida." });
    }
  } catch (err) {
    return salida({ ok: false, error: "Error interno del servidor: " + err.message });
  }
}

function salida(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Genera números de referencia tipo SOL-2026-0001 / DOC-2026-0001, sin repetirse. */
function siguienteNumero(prefijo) {
  const props = PropertiesService.getScriptProperties();
  const anio = new Date().getFullYear();
  const clave = "contador_" + prefijo + "_" + anio;
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const n = parseInt(props.getProperty(clave) || "0", 10) + 1;
    props.setProperty(clave, String(n));
    return prefijo + "-" + anio + "-" + String(n).padStart(4, "0");
  } finally {
    lock.releaseLock();
  }
}

/* ===================== Solicitud de propuesta ===================== */

function manejarPropuesta(d) {
  if (d.sitio_web) return { ok: false, error: "Solicitud rechazada." }; // campo trampa anti-spam
  if (!d.nombre || !d.email || !d.telefono) {
    return { ok: false, error: "Faltan datos obligatorios." };
  }

  const ref = siguienteNumero("SOL");
  const fecha = new Date();

  const socio = d.socio && SOCIOS[d.socio] ? SOCIOS[d.socio] : null;
  const destinatarios = [CORREO_GENERAL];
  if (socio && socio.email && socio.email !== CORREO_GENERAL) destinatarios.push(socio.email);

  GmailApp.sendEmail(
    destinatarios.join(","),
    "Nueva solicitud de propuesta – " + ref,
    construirCuerpoPropuesta(d, ref, fecha, socio)
  );

  let confirmacionCliente = false;
  if (d.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) {
    try {
      GmailApp.sendEmail(
        d.email,
        "Hemos recibido tu solicitud – " + ref,
        "Hola " + (d.nombre || "") + ",\n\n" +
        "Recibimos tu solicitud de propuesta en CGI Partners. Tu número de referencia es " + ref + ".\n\n" +
        "En breve nos pondremos en contacto contigo.\n\n— CGI Partners\n" + CORREO_GENERAL
      );
      confirmacionCliente = true;
    } catch (err) {
      // Si falla el correo de confirmación, no bloquea la solicitud principal.
    }
  }

  return { ok: true, ref: ref, fecha: fecha.toISOString(), confirmacionCliente: confirmacionCliente };
}

function construirCuerpoPropuesta(d, ref, fecha, socio) {
  const lineas = [
    "Nueva solicitud de propuesta – " + ref,
    "Fecha: " + fecha.toLocaleString("es-PA"),
    "",
    "Servicios de interés: " + (d.servicios || []).join(", "),
    "Tipo de cliente: " + (d.tipo || ""),
    d.empresa ? "Empresa: " + d.empresa : "",
    d.sector ? "Actividad: " + d.sector : "",
    "",
    "Nombre: " + d.nombre,
    "Correo: " + d.email,
    "Teléfono: " + d.telefono,
    "Prefiere contacto por: " + (d.via || ""),
    d.mensaje ? "\nComentarios:\n" + d.mensaje : "",
    socio ? "\nDirigido a: " + socio.nombre : ""
  ];
  return lineas.filter(function (l) { return l !== ""; }).join("\n");
}

/* ===================== Portal de documentos y certificaciones ===================== */

function carpetaRaiz() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("carpeta_raiz");
  if (id) {
    try {
      return DriveApp.getFolderById(id);
    } catch (err) {
      // La carpeta fue borrada o movida a la papelera; se crea una nueva abajo.
    }
  }
  const carpeta = DriveApp.createFolder("CGI Partners - Portal de clientes");
  props.setProperty("carpeta_raiz", carpeta.getId());
  return carpeta;
}

function manejarIniciar(d) {
  if (d.sitio_web) return { ok: false, error: "Solicitud rechazada." };
  return d.tipo === "certificacion" ? iniciarCertificacion(d) : iniciarDocumentos(d);
}

function validarArchivos(archivos, maxArchivos, maxMbArchivo, maxMbEnvio) {
  if (!archivos.length) return "No se recibió ningún archivo.";
  if (archivos.length > maxArchivos) return "Se permiten como máximo " + maxArchivos + " archivos.";
  let total = 0;
  for (let i = 0; i < archivos.length; i++) {
    if (archivos[i].tamano > maxMbArchivo * MB) {
      return "El archivo \"" + archivos[i].nombre + "\" supera " + maxMbArchivo + " MB.";
    }
    total += archivos[i].tamano;
  }
  if (total > maxMbEnvio * MB) return "El envío supera " + maxMbEnvio + " MB en total.";
  return null;
}

function iniciarDocumentos(d) {
  if (!d.empresa || !d.ruc || !d.correo) {
    return { ok: false, error: "Faltan datos obligatorios." };
  }
  const archivos = d.archivos || [];
  const err = validarArchivos(archivos, LIMITE_ARCHIVOS, LIMITE_MB_ARCHIVO, LIMITE_MB_ENVIO);
  if (err) return { ok: false, error: err };

  const ref = siguienteNumero("DOC");
  const token = Utilities.getUuid();
  const carpeta = carpetaRaiz().createFolder(ref + " - " + d.empresa + (d.periodo ? " - " + d.periodo : ""));

  const sesion = {
    tipo: "documentos",
    ref: ref,
    empresa: d.empresa,
    ruc: d.ruc,
    persona: d.persona || "",
    correo: d.correo,
    telefono: d.telefono || "",
    periodo: d.periodo || "",
    observaciones: d.observaciones || "",
    carpetaId: carpeta.getId(),
    esperados: archivos.length,
    recibidos: [],
    creado: new Date().toISOString()
  };
  PropertiesService.getScriptProperties().setProperty("sesion_" + token, JSON.stringify(sesion));

  return { ok: true, ref: ref, token: token };
}

function iniciarCertificacion(d) {
  if (!d.nombre || !d.numeroDocumento || !d.correoCliente || !d.telefonoCliente || !d.finalidad || !d.destinatario || !(parseFloat(d.monto) > 0)) {
    return { ok: false, error: "Faltan datos obligatorios." };
  }
  const archivos = d.archivos || [];
  const err = validarArchivos(archivos, CERT_LIMITE_ARCHIVOS, CERT_LIMITE_MB_ARCHIVO, CERT_LIMITE_MB_ENVIO);
  if (err) return { ok: false, error: err };

  const ref = siguienteNumero("CERT");
  const token = Utilities.getUuid();
  const carpeta = carpetaRaiz().createFolder(ref + " - " + d.nombre);

  const sesion = {
    tipo: "certificacion",
    ref: ref,
    token: token,
    tratamiento: d.tratamiento || "",
    nombre: d.nombre,
    tipoDocumento: d.tipoDocumento || "",
    numeroDocumento: d.numeroDocumento,
    correo: d.correoCliente,
    telefono: d.telefonoCliente,
    monto: d.monto,
    montoLetras: d.montoLetras || "",
    procedencia: d.procedencia || "",
    finalidad: d.finalidad,
    destinatario: d.destinatario,
    fechaCertificacion: d.fecha || "",
    carpetaId: carpeta.getId(),
    esperados: archivos.length,
    recibidos: [],
    creado: new Date().toISOString()
  };
  PropertiesService.getScriptProperties().setProperty("sesion_" + token, JSON.stringify(sesion));

  return { ok: true, ref: ref, token: token };
}

function manejarSubir(d) {
  const props = PropertiesService.getScriptProperties();
  const clave = "sesion_" + d.token;
  const raw = props.getProperty(clave);
  if (!raw) return { ok: false, error: "La sesión expiró o no es válida. Vuelva a iniciar el envío." };

  const sesion = JSON.parse(raw);
  if (sesion.ref !== d.ref) return { ok: false, error: "La sesión no coincide." };

  const carpeta = DriveApp.getFolderById(sesion.carpetaId);
  const nombreCat = CATEGORIAS[d.categoria] || "Otros";
  const existentes = carpeta.getFoldersByName(nombreCat);
  const subcarpeta = existentes.hasNext() ? existentes.next() : carpeta.createFolder(nombreCat);

  const bytes = Utilities.base64Decode(d.datos);
  const blob = Utilities.newBlob(bytes, d.mime || "application/octet-stream", d.nombre || "archivo");
  subcarpeta.createFile(blob);

  sesion.recibidos.push({ nombre: d.nombre, categoria: d.categoria });
  props.setProperty(clave, JSON.stringify(sesion));

  return { ok: true };
}

/** Se llama cuando el cliente termina de subir (incluso si quedaron archivos fallidos). */
function manejarFinalizar(d) {
  const props = PropertiesService.getScriptProperties();
  const clave = "sesion_" + d.token;
  const raw = props.getProperty(clave);
  if (!raw) return { ok: false, error: "La sesión expiró o no es válida." };

  const sesion = JSON.parse(raw);
  if (sesion.ref !== d.ref) return { ok: false, error: "La sesión no coincide." };

  // Si ya se finalizó antes (reintento del cliente), se repite el mismo resultado sin reenviar correos.
  if (sesion.finalizado) {
    return reciboFinalizacion(sesion);
  }

  const carpeta = DriveApp.getFolderById(sesion.carpetaId);
  const fecha = new Date();

  if (sesion.tipo === "certificacion") {
    notificarCertificacion(sesion, carpeta);
  } else {
    notificarEnvioDocumentos(sesion, carpeta);
  }

  sesion.finalizado = true;
  sesion.fechaFinal = fecha.toISOString();
  props.setProperty(clave, JSON.stringify(sesion));

  return reciboFinalizacion(sesion);
}

function reciboFinalizacion(sesion) {
  const base = { ok: true, ref: sesion.ref, fecha: sesion.fechaFinal, recibidos: sesion.recibidos.length };
  if (sesion.tipo === "certificacion") {
    base.confirmacionCliente = !!sesion.confirmacionCliente;
  } else {
    base.porCategoria = contarPorCategoria(sesion.recibidos);
  }
  return base;
}

function contarPorCategoria(recibidos) {
  const conteo = {};
  recibidos.forEach(function (r) { conteo[r.categoria] = (conteo[r.categoria] || 0) + 1; });
  return conteo;
}

function notificarEnvioDocumentos(sesion, carpeta) {
  const porCategoria = contarPorCategoria(sesion.recibidos);
  const resumenCats = Object.keys(porCategoria).map(function (id) {
    return (CATEGORIAS[id] || id) + ": " + porCategoria[id];
  });
  const cuerpo = [
    "Nueva documentación recibida – " + sesion.ref,
    "Empresa: " + sesion.empresa,
    "RUC: " + sesion.ruc,
    "Contacto: " + sesion.persona + " · " + sesion.correo + " · " + sesion.telefono,
    sesion.periodo ? "Período: " + sesion.periodo : "",
    sesion.observaciones ? "Observaciones: " + sesion.observaciones : "",
    "",
    "Archivos recibidos: " + sesion.recibidos.length
  ].concat(resumenCats).concat([
    "",
    "Carpeta en Drive: " + carpeta.getUrl()
  ]);
  GmailApp.sendEmail(
    CORREO_GENERAL,
    "Documentación recibida – " + sesion.ref,
    cuerpo.filter(function (l) { return l !== ""; }).join("\n")
  );
}

/**
 * Arma el texto exacto de la certificación de ingresos (según el formato de
 * Fernando) con los datos de la sesión, y la entrega como un PDF.
 *
 * Es un BORRADOR para que Fernando lo revise: todavía no lleva su firma ni el
 * logo del encabezado. Él lo descarga, lo revisa, lo firma como lo hace
 * normalmente y lo envía al cliente por correo o WhatsApp una vez confirmado
 * el pago — eso queda fuera de este sistema por ahora.
 */
function generarCertificadoPDF(sesion) {
  const partes = String(sesion.fechaCertificacion || "").split("-");
  const anioCert = partes[0] || "";
  const mesCertNum = parseInt(partes[1], 10) || 0;
  const diaCertNum = parseInt(partes[2], 10) || 0;
  const mesCertNombre = MESES_ES[mesCertNum - 1] || "";
  const diaCertLetras = DIAS_LETRAS_ES[diaCertNum] || String(diaCertNum);

  const hoy = new Date();
  const fechaHoyTexto = hoy.getDate() + " de " + MESES_ES[hoy.getMonth()] + " de " + hoy.getFullYear();

  const tratamiento = sesion.tratamiento || "";
  const esFemenino = tratamiento === "Señora";
  const tipoDocTexto = (!sesion.tipoDocumento || sesion.tipoDocumento === "Otro")
    ? "documento de identidad"
    : sesion.tipoDocumento.toLowerCase();

  const monto = parseFloat(sesion.monto) || 0;
  const montoTexto = "B/. " + monto.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const doc = DocumentApp.create("Borrador – " + sesion.ref + " – " + sesion.nombre);
  const body = doc.getBody();
  body.clear();
  body.setMarginTop(54).setMarginBottom(54).setMarginLeft(72).setMarginRight(72);

  body.appendParagraph("Fernando A. Cota").setBold(true).setFontSize(12);
  body.appendParagraph("Contador Público Autorizado").setItalic(true).setFontSize(10);
  body.appendParagraph("");

  body.appendParagraph("Panamá, " + fechaHoyTexto).setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
  body.appendParagraph("");
  body.appendParagraph("Señores");
  body.appendParagraph(sesion.destinatario || "");
  body.appendParagraph("");

  body.appendParagraph(
    "El suscrito Contador Público Autorizado Fernando Alberto Cota García, con cédula de identidad personal " +
    "No. 3-714-2245 y licencia de idoneidad No. 0663-2017, actuando en el ejercicio de la profesión a solicitud " +
    "de la parte interesada, previo examen de la documentación y basado en los hechos de conformidad a las " +
    "normas y procedimientos establecidos en la Ley 280 de 30 de diciembre de 2021, con respecto a la facultad " +
    "de dar fe pública correspondiente a la profesión."
  ).setAlignment(DocumentApp.HorizontalAlignment.JUSTIFY);
  body.appendParagraph("");

  body.appendParagraph("CERTIFICO").setBold(true).setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  body.appendParagraph("");

  body.appendParagraph(
    "Que " + (tratamiento ? tratamiento.toLowerCase() + " " : "") + sesion.nombre + ", portador" + (esFemenino ? "a" : "") +
    " de " + tipoDocTexto + " No. " + sesion.numeroDocumento + ", según la documentación financiera suministrada " +
    "para su revisión, mantiene ingresos mensuales por un monto de " + montoTexto +
    (sesion.montoLetras ? " (" + sesion.montoLetras + ")" : "") + "."
  ).setAlignment(DocumentApp.HorizontalAlignment.JUSTIFY);
  body.appendParagraph("");

  body.appendParagraph(
    "El monto certificado proviene de " + (sesion.procedencia || "") + " y se encuentra sustentado en la " +
    "documentación financiera y bancaria proporcionada para revisión, incluyendo la referencia bancaria " +
    "correspondiente, siendo presentado exclusivamente para efectos de " + (sesion.finalidad || "") + "."
  ).setAlignment(DocumentApp.HorizontalAlignment.JUSTIFY);
  body.appendParagraph("");

  body.appendParagraph(
    "La presente certificación se limita exclusivamente a la revisión de la documentación proporcionada por el " +
    "interesado y se emite a solicitud de éste para los fines indicados."
  ).setAlignment(DocumentApp.HorizontalAlignment.JUSTIFY);
  body.appendParagraph("");

  body.appendParagraph(
    "Dado en la ciudad de Panamá, a los " + diaCertLetras + " (" + diaCertNum + ") días del mes de " +
    mesCertNombre + " de " + anioCert + "."
  ).setAlignment(DocumentApp.HorizontalAlignment.JUSTIFY);
  body.appendParagraph("");
  body.appendParagraph("");

  body.appendParagraph("Atentamente,");
  body.appendParagraph("");
  body.appendParagraph("Fernando Alberto Cota G.").setBold(true);
  body.appendParagraph("CIP: 3-714-2245");
  body.appendParagraph("C.P.A.: 0663-2017");
  body.appendParagraph("fcota@cgipartners-pa.com");
  body.appendParagraph("+507-6311-8151");
  body.appendParagraph("+507-6364-8769");

  doc.saveAndClose();
  const archivoDoc = DriveApp.getFileById(doc.getId());
  const pdf = archivoDoc.getAs("application/pdf").setName(sesion.ref + " - Certificación de ingresos (borrador).pdf");
  archivoDoc.setTrashed(true); // solo se conserva el PDF, no el documento de Google intermedio
  return pdf;
}

function notificarCertificacion(sesion, carpeta) {
  let pdf = null;
  let errorPdf = "";
  try {
    pdf = generarCertificadoPDF(sesion);
    carpeta.createFile(pdf);
  } catch (err) {
    // Si falla la generación del PDF, se avisa en el correo (con el detalle técnico) pero no se bloquea la solicitud.
    errorPdf = err && err.message ? err.message : String(err);
  }

  const cuerpo = [
    "Nueva solicitud de certificación de ingresos – " + sesion.ref,
    "",
    "Solicitante: " + (sesion.tratamiento ? sesion.tratamiento + " " : "") + sesion.nombre,
    "Documento: " + sesion.tipoDocumento + " " + sesion.numeroDocumento,
    "Correo: " + sesion.correo,
    "WhatsApp/teléfono: " + sesion.telefono,
    "Ingreso mensual: B/. " + sesion.monto + (sesion.montoLetras ? " (" + sesion.montoLetras + ")" : ""),
    "Procedencia de los ingresos: " + sesion.procedencia,
    "Finalidad: " + sesion.finalidad,
    "Dirigida a: " + sesion.destinatario,
    "Fecha de la certificación: " + sesion.fechaCertificacion,
    "",
    "Pago del trámite (" + CERT_COSTO + "): comprobante adjunto en la carpeta de Drive.",
    "Documentos recibidos: " + sesion.recibidos.length,
    "Carpeta en Drive: " + carpeta.getUrl(),
    "",
    pdf
      ? "Se adjunta el borrador de la certificación en PDF. Revísela y el comprobante de pago; si todo está en orden, fírmela con su herramienta digital y use el siguiente enlace para enviársela ya firmada al cliente por correo y WhatsApp:"
      : "No se pudo generar el borrador en PDF automáticamente (detalle técnico: " + errorPdf + "). Redacte la certificación manualmente con los datos de arriba. Cuando la tenga firmada, use el siguiente enlace para enviársela al cliente:",
    SITIO_URL + "enviar-certificacion.html?ref=" + encodeURIComponent(sesion.ref) + "&token=" + encodeURIComponent(sesion.token)
  ];
  GmailApp.sendEmail(
    CORREO_GENERAL,
    "Nueva certificación de ingresos – " + sesion.ref,
    cuerpo.filter(function (l) { return l !== ""; }).join("\n"),
    pdf ? { attachments: [pdf] } : {}
  );

  if (sesion.correo && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sesion.correo)) {
    try {
      GmailApp.sendEmail(
        sesion.correo,
        "Hemos recibido tu solicitud de certificación – " + sesion.ref,
        "Hola " + (sesion.nombre || "") + ",\n\n" +
        "Recibimos tu solicitud de certificación de ingresos en CGI Partners. Tu número de referencia es " + sesion.ref + ".\n\n" +
        "Un Contador Público Autorizado revisará tu información y documentos; si todo está conforme, te enviaremos la certificación a este correo. Si falta algún dato, te escribiremos.\n\n" +
        "— CGI Partners\n" + CORREO_GENERAL
      );
      sesion.confirmacionCliente = true;
    } catch (err) {
      // Si falla el correo de confirmación, no bloquea el registro de la solicitud.
    }
  }
}

/* ===================== Envío de la certificación ya firmada al cliente ===================== */

/**
 * La usa enviar-certificacion.html: Fernando sube ahí la certificación ya
 * firmada con su herramienta digital (solo después de validar los datos y el
 * comprobante de pago), y esta función se la envía al cliente por correo,
 * y le entrega a Fernando un enlace de WhatsApp ya redactado para que adjunte
 * el mismo archivo y se lo envíe también por ese medio.
 */
function manejarEnviarFirmada(d) {
  const props = PropertiesService.getScriptProperties();
  const clave = "sesion_" + d.token;
  const raw = props.getProperty(clave);
  if (!raw) return { ok: false, error: "El enlace no es válido o venció. Verifique el enlace en el correo de la solicitud." };

  const sesion = JSON.parse(raw);
  if (sesion.ref !== d.ref) return { ok: false, error: "El enlace no coincide con esta solicitud." };
  if (sesion.tipo !== "certificacion") return { ok: false, error: "Esta solicitud no es una certificación de ingresos." };
  if (!d.datos) return { ok: false, error: "Falta el archivo firmado." };

  const bytes = Utilities.base64Decode(d.datos);
  const blob = Utilities.newBlob(bytes, d.mime || "application/pdf", d.nombre || (sesion.ref + " - Certificación de ingresos (firmada).pdf"));
  DriveApp.getFolderById(sesion.carpetaId).createFile(blob);

  GmailApp.sendEmail(
    sesion.correo,
    "Su certificación de ingresos – " + sesion.ref,
    "Hola " + (sesion.nombre || "") + ",\n\n" +
    "Adjunto a este correo encontrará su certificación de ingresos, ya firmada por nuestro Contador Público Autorizado.\n\n" +
    "Gracias por confiar en CGI Partners.\n\n— CGI Partners\n" + CORREO_GENERAL,
    { attachments: [blob] }
  );

  sesion.enviadaAlCliente = true;
  sesion.fechaEnvioCliente = new Date().toISOString();
  props.setProperty(clave, JSON.stringify(sesion));

  let telefono = String(sesion.telefono || "").replace(/[^0-9]/g, "");
  if (telefono && !telefono.startsWith("507")) telefono = "507" + telefono; // números de Panamá sin código de país

  return {
    ok: true,
    correo: sesion.correo,
    telefono: telefono,
    nombre: sesion.nombre,
    ref: sesion.ref
  };
}
