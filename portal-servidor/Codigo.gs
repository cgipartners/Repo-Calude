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
  soporte:   "Documentos de ingresos"
};

const MB = 1048576;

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
  if (!d.nombre || !d.numeroDocumento || !d.correoCliente || !d.finalidad || !d.destinatario || !(parseFloat(d.monto) > 0)) {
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
    tratamiento: d.tratamiento || "",
    nombre: d.nombre,
    tipoDocumento: d.tipoDocumento || "",
    numeroDocumento: d.numeroDocumento,
    correo: d.correoCliente,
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

function notificarCertificacion(sesion, carpeta) {
  const cuerpo = [
    "Nueva solicitud de certificación de ingresos – " + sesion.ref,
    "",
    "Solicitante: " + (sesion.tratamiento ? sesion.tratamiento + " " : "") + sesion.nombre,
    "Documento: " + sesion.tipoDocumento + " " + sesion.numeroDocumento,
    "Correo: " + sesion.correo,
    "Ingreso mensual: B/. " + sesion.monto + (sesion.montoLetras ? " (" + sesion.montoLetras + ")" : ""),
    "Procedencia de los ingresos: " + sesion.procedencia,
    "Finalidad: " + sesion.finalidad,
    "Dirigida a: " + sesion.destinatario,
    "Fecha de la certificación: " + sesion.fechaCertificacion,
    "",
    "Documentos recibidos: " + sesion.recibidos.length,
    "Carpeta en Drive: " + carpeta.getUrl()
  ];
  GmailApp.sendEmail(
    CORREO_GENERAL,
    "Nueva certificación de ingresos – " + sesion.ref,
    cuerpo.filter(function (l) { return l !== ""; }).join("\n")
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
