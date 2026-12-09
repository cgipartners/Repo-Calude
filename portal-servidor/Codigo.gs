/**
 * CGI Partners — servidor del sitio web (Google Apps Script).
 * Atiende desde cgipartners-pa.com:
 *   1) El formulario "Solicitar propuesta" (accion: "propuesta").
 *   2) El portal de clientes para subir documentos
 *      (accion: "iniciar" / "subir" / "finalizar").
 *   3) Certificaciones de ingresos (certificacion-ingresos.html) — pendiente:
 *      ese archivo aún no se ha recibido, así que todavía no está conectado aquí.
 *
 * No requiere ninguna configuración adicional: la primera vez que recibe un
 * archivo del portal, crea automáticamente una carpeta en Google Drive
 * llamada "CGI Partners - Portal de clientes" y guarda ahí todo.
 *
 * Ver GUIA-ACTIVACION.md en esta misma carpeta para los pasos de instalación.
 */

const CORREO_GENERAL = "admin@cgipartners-pa.com";

// Debe coincidir con los "id" de CONTACTO.socios en index.html.
const SOCIOS = {
  fernando: { nombre: "Fernando Alberto Cota García", email: "fcota@cgipartners-pa.com" },
  liliana:  { nombre: "Liliana Gómez Sánchez",        email: "" } // sin correo propio por ahora
};

// Debe coincidir con PORTAL_CONFIG en index.html.
const LIMITE_MB_ARCHIVO = 15;
const LIMITE_ARCHIVOS   = 40;
const LIMITE_MB_ENVIO   = 250;

// Debe coincidir con CATS en index.html (sección "Portal de clientes").
const CATEGORIAS = {
  bancos:    "A. Documentación bancaria",
  ingresos:  "B. Ingresos",
  egresos:   "C. Egresos",
  adicional: "D. Documentación adicional"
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

/* ===================== Portal de clientes (documentos) ===================== */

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
  if (!d.empresa || !d.ruc || !d.correo) {
    return { ok: false, error: "Faltan datos obligatorios." };
  }
  const archivos = d.archivos || [];
  if (!archivos.length) return { ok: false, error: "No se recibió ningún archivo." };
  if (archivos.length > LIMITE_ARCHIVOS) {
    return { ok: false, error: "Se permiten como máximo " + LIMITE_ARCHIVOS + " archivos." };
  }
  let total = 0;
  for (let i = 0; i < archivos.length; i++) {
    const a = archivos[i];
    if (a.tamano > LIMITE_MB_ARCHIVO * MB) {
      return { ok: false, error: "El archivo \"" + a.nombre + "\" supera " + LIMITE_MB_ARCHIVO + " MB." };
    }
    total += a.tamano;
  }
  if (total > LIMITE_MB_ENVIO * MB) {
    return { ok: false, error: "El envío supera " + LIMITE_MB_ENVIO + " MB en total." };
  }

  const ref = siguienteNumero("DOC");
  const token = Utilities.getUuid();
  const raiz = carpetaRaiz();
  const carpeta = raiz.createFolder(ref + " - " + d.empresa + (d.periodo ? " - " + d.periodo : ""));

  const sesion = {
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

  // Si ya se finalizó antes (reintento del cliente), se repite el mismo recibo sin reenviar el correo.
  if (sesion.finalizado) {
    return {
      ok: true, ref: sesion.ref, fecha: sesion.fechaFinal,
      recibidos: sesion.recibidos.length, porCategoria: contarPorCategoria(sesion.recibidos)
    };
  }

  const porCategoria = contarPorCategoria(sesion.recibidos);
  const carpeta = DriveApp.getFolderById(sesion.carpetaId);
  const fecha = new Date();

  notificarEnvioCompleto(sesion, carpeta, porCategoria);

  sesion.finalizado = true;
  sesion.fechaFinal = fecha.toISOString();
  props.setProperty(clave, JSON.stringify(sesion));

  return { ok: true, ref: sesion.ref, fecha: sesion.fechaFinal, recibidos: sesion.recibidos.length, porCategoria: porCategoria };
}

function contarPorCategoria(recibidos) {
  const conteo = {};
  recibidos.forEach(function (r) { conteo[r.categoria] = (conteo[r.categoria] || 0) + 1; });
  return conteo;
}

function notificarEnvioCompleto(sesion, carpeta, porCategoria) {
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
