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
  _exportarComoDocx(doc); // también pide el permiso para exportar a Word (UrlFetchApp)
  DriveApp.getFileById(doc.getId()).setTrashed(true);
}

/**
 * Exporta un Documento de Google ya creado (DocumentApp) a Word (.docx).
 * DriveApp.getFileById(id).getAs(MimeType.MICROSOFT_WORD) NO funciona para
 * convertir un Google Doc a Word (da error de conversión); hay que pedirle
 * el archivo directamente a la URL de exportación de Documentos de Google.
 */
function _exportarComoDocx(doc) {
  const url = "https://docs.google.com/document/d/" + doc.getId() + "/export?format=docx";
  const resp = UrlFetchApp.fetch(url, {
    headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true
  });
  if (resp.getResponseCode() !== 200) {
    throw new Error("No se pudo exportar el documento a Word (código " + resp.getResponseCode() + ").");
  }
  return resp.getBlob();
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
 * Logo de CGI Partners en miniatura (JPEG 220x220), para el encabezado del
 * documento de certificación. Si algún día cambia el logo, basta con
 * reemplazar este texto por el base64 de la imagen nueva.
 */
const LOGO_CGI_B64 = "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";

const COLOR_ROJO_CERT = "#B3261E";

/** Agrega una barra roja delgada de borde a borde (como línea decorativa) a un encabezado, pie o cuerpo. */
function _lineaRojaCert(seccion) {
  const tabla = seccion.appendTable([[""]]);
  tabla.setBorderWidth(0);
  const celda = tabla.getCell(0, 0);
  celda.setBackgroundColor(COLOR_ROJO_CERT);
  celda.setPaddingTop(2).setPaddingBottom(2).setPaddingLeft(0).setPaddingRight(0);
  celda.getChild(0).asParagraph().setFontFamily("Arial").setFontSize(1);
  return tabla;
}

/** Agrega un párrafo a "body" con la fuente fija del documento (Arial), sin heredar negrita/cursiva de párrafos anteriores. */
function _parrafoCert(body, texto, opts) {
  opts = opts || {};
  const p = body.appendParagraph(texto);
  p.setFontFamily("Arial");
  p.setFontSize(opts.size || 11);
  p.setBold(!!opts.bold);
  p.setItalic(!!opts.italic);
  p.setAlignment(opts.align || DocumentApp.HorizontalAlignment.LEFT);
  return p;
}

/**
 * Arma el texto exacto de la certificación de ingresos (según el formato de
 * Fernando) con los datos de la sesión, con el logo y las líneas rojas de
 * encabezado/pie, y la entrega como un documento de Word (.docx) editable.
 *
 * Es un BORRADOR para que Fernando lo revise y edite si hace falta: todavía
 * no lleva su firma. Él lo descarga, lo revisa, lo firma con su herramienta
 * de firma digital, lo convierte a PDF y lo envía al cliente (por correo y
 * WhatsApp) desde enviar-certificacion.html una vez confirmado el pago.
 */
function generarCertificadoDocx(sesion) {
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
  body.setMarginTop(36).setMarginBottom(28).setMarginLeft(72).setMarginRight(72);

  // Encabezado: logo centrado + línea roja.
  const header = doc.addHeader();
  const logoBlob = Utilities.newBlob(Utilities.base64Decode(LOGO_CGI_B64), "image/jpeg", "logo.jpg");
  const imagen = header.appendImage(logoBlob);
  imagen.setWidth(64).setHeight(64);
  imagen.getParent().asParagraph().setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  _lineaRojaCert(header);

  // Pie: línea roja.
  const footer = doc.addFooter();
  _lineaRojaCert(footer);

  _parrafoCert(body, "Fernando A. Cota", { bold: true, size: 12 });
  _parrafoCert(body, "Contador Público Autorizado", { italic: true, size: 10 });
  _parrafoCert(body, "");

  _parrafoCert(body, "Panamá, " + fechaHoyTexto, { align: DocumentApp.HorizontalAlignment.RIGHT });
  _parrafoCert(body, "");
  _parrafoCert(body, "Señores");
  _parrafoCert(body, sesion.destinatario || "");
  _parrafoCert(body, "");

  _parrafoCert(body,
    "El suscrito Contador Público Autorizado Fernando Alberto Cota García, con cédula de identidad personal " +
    "No. 3-714-2245 y licencia de idoneidad No. 0663-2017, actuando en el ejercicio de la profesión a solicitud " +
    "de la parte interesada, previo examen de la documentación y basado en los hechos de conformidad a las " +
    "normas y procedimientos establecidos en la Ley 280 de 30 de diciembre de 2021, con respecto a la facultad " +
    "de dar fe pública correspondiente a la profesión.",
    { align: DocumentApp.HorizontalAlignment.JUSTIFY }
  );
  _parrafoCert(body, "");

  _parrafoCert(body, "CERTIFICO", { bold: true, align: DocumentApp.HorizontalAlignment.CENTER });
  _parrafoCert(body, "");

  _parrafoCert(body,
    "Que " + (tratamiento ? tratamiento.toLowerCase() + " " : "") + sesion.nombre + ", portador" + (esFemenino ? "a" : "") +
    " de " + tipoDocTexto + " No. " + sesion.numeroDocumento + ", según la documentación financiera suministrada " +
    "para su revisión, mantiene ingresos mensuales por un monto de " + montoTexto +
    (sesion.montoLetras ? " (" + sesion.montoLetras + ")" : "") + ".",
    { align: DocumentApp.HorizontalAlignment.JUSTIFY }
  );
  _parrafoCert(body, "");

  _parrafoCert(body,
    "El monto certificado proviene de " + (sesion.procedencia || "") + " y se encuentra sustentado en la " +
    "documentación financiera y bancaria proporcionada para revisión, incluyendo la referencia bancaria " +
    "correspondiente, siendo presentado exclusivamente para efectos de " + (sesion.finalidad || "") + ".",
    { align: DocumentApp.HorizontalAlignment.JUSTIFY }
  );
  _parrafoCert(body, "");

  _parrafoCert(body,
    "La presente certificación se limita exclusivamente a la revisión de la documentación proporcionada por el " +
    "interesado y se emite a solicitud de éste para los fines indicados.",
    { align: DocumentApp.HorizontalAlignment.JUSTIFY }
  );
  _parrafoCert(body, "");

  _parrafoCert(body,
    "Dado en la ciudad de Panamá, a los " + diaCertLetras + " (" + diaCertNum + ") días del mes de " +
    mesCertNombre + " de " + anioCert + ".",
    { align: DocumentApp.HorizontalAlignment.JUSTIFY }
  );
  _parrafoCert(body, "");
  _parrafoCert(body, "");

  _parrafoCert(body, "Atentamente,");
  _parrafoCert(body, "");
  _parrafoCert(body, "Fernando Alberto Cota G.", { bold: true });
  _parrafoCert(body, "CIP: 3-714-2245");
  _parrafoCert(body, "C.P.A.: 0663-2017");
  _parrafoCert(body, "fcota@cgipartners-pa.com");
  _parrafoCert(body, "+507-6311-8151");
  _parrafoCert(body, "+507-6364-8769");

  doc.saveAndClose();
  const archivoDoc = DriveApp.getFileById(doc.getId());
  const docx = _exportarComoDocx(doc).setName(sesion.ref + " - Certificación de ingresos (borrador editable).docx");
  archivoDoc.setTrashed(true); // solo se conserva el .docx exportado, no el documento de Google intermedio
  return docx;
}

function notificarCertificacion(sesion, carpeta) {
  let docx = null;
  let errorDocx = "";
  try {
    docx = generarCertificadoDocx(sesion);
    carpeta.createFile(docx);
  } catch (err) {
    // Si falla la generación del documento, se avisa en el correo (con el detalle técnico) pero no se bloquea la solicitud.
    errorDocx = err && err.message ? err.message : String(err);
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
    docx
      ? "Se adjunta el borrador de la certificación en Word (editable). Revísela, corríjala si hace falta, y el comprobante de pago; si todo está en orden, fírmela (puede convertirla a PDF con su herramienta de firma digital) y use el siguiente enlace para enviársela ya firmada al cliente por correo y WhatsApp:"
      : "No se pudo generar el borrador en Word automáticamente (detalle técnico: " + errorDocx + "). Redacte la certificación manualmente con los datos de arriba. Cuando la tenga firmada, use el siguiente enlace para enviársela al cliente:",
    SITIO_URL + "enviar-certificacion.html?ref=" + encodeURIComponent(sesion.ref) + "&token=" + encodeURIComponent(sesion.token)
  ];
  GmailApp.sendEmail(
    CORREO_GENERAL,
    "Nueva certificación de ingresos – " + sesion.ref,
    cuerpo.filter(function (l) { return l !== ""; }).join("\n"),
    docx ? { attachments: [docx] } : {}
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
