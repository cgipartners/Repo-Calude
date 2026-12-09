/**
 * Configuración compartida de CGI Partners (contacto + conexión con el servidor).
 * La usan las páginas aparte del sitio principal (ej. certificacion-ingresos.html),
 * que no llevan esta configuración incrustada como sí la lleva index.html.
 *
 * Si cambian datos de contacto aquí, revisa que también coincidan con los que
 * están escritos dentro de index.html (CONTACTO), ya que index.html no lee este
 * archivo — mantiene su propia copia para funcionar sola sin depender de nada externo.
 */
window.CGI_CONFIG = {
  /* Dirección de la aplicación web de Google Apps Script (termina en /exec).
     Se obtiene al activar el servidor (ver portal-servidor/GUIA-ACTIVACION.md). */
  servidor: "https://script.google.com/macros/s/AKfycbwjh6iLZFg7yvfNVGOVRKQsM2QGUpxeyiAA8cNQpsrbb5-OVFqWA9bfywQUHz76Qjuk/exec",

  /* Clave pública opcional de Cloudflare Turnstile (anti-robots, no usada por ahora). */
  turnstileSiteKey: "",

  contacto: {
    ubicacion: "El Dorado, Ciudad de Panamá",
    direccion: "Edificio Century Tower, Piso 6, Oficina 21",
    coordenadas: { lat: 9.0029379, lng: -79.5325704 },
    mapsFicha: "https://maps.app.goo.gl/eW8ZdVqVucsuqLbu6",
    mapaBusqueda: "Edificio Century Tower, El Dorado, Ciudad de Panamá",
    correoGeneral: "admin@cgipartners-pa.com",
    telefonoGeneral: "+507 6364-8769",
    whatsappGeneral: "50763648769",
    correoHojasDeVida: "admin@cgipartners-pa.com",
    horario: "Lunes a viernes, 8:00 a. m. – 5:00 p. m.",
    horarioCorto: "Lun – Vie · 8:00 a. m. – 5:00 p. m.",
    socios: [
      { id: "fernando", nombre: "Fernando Alberto Cota García", corto: "Fernando Cota", rol: "Socio fundador",
        email: "fcota@cgipartners-pa.com", telefono: "+507 6311-8151", whatsapp: "50763118151",
        linkedin: "https://www.linkedin.com/in/fernando-alberto-cota-garcia-242089109",
        cpa: "Contador Público Autorizado (CPA)" },
      { id: "liliana", nombre: "Liliana Gómez Sánchez", corto: "Liliana Gómez", rol: "Socia",
        email: "", telefono: "+507 6677-6938", whatsapp: "50766776938",
        linkedin: "https://www.linkedin.com/in/lilianagomezsanchez/",
        cpa: "Contadora Pública Autorizada (CPA)" }
    ]
  }
};

(function (c) {
  var k = c.contacto, q = k.coordenadas.lat + "," + k.coordenadas.lng;
  k.mapsUrl = k.mapsFicha || ("https://www.google.com/maps/search/?api=1&query=" + q);
  k.comoLlegarUrl = "https://www.google.com/maps/dir/?api=1&destination=" + q;
  k.wazeUrl = "https://waze.com/ul?ll=" + q + "&navigate=yes";
  k.mapaEmbed = "https://maps.google.com/maps?q=" + q + "&z=17&output=embed";
  /* Llamada al servidor: JSON en texto plano (sin verificación previa del navegador). */
  c.llamarServidor = function (datos, ms) {
    var ctl = ("AbortController" in window) ? new AbortController() : null, t = ctl && setTimeout(function () { ctl.abort(); }, ms || 60000);
    return fetch(c.servidor, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(datos), redirect: "follow", signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); })
      .finally(function () { if (t) clearTimeout(t); });
  };
})(window.CGI_CONFIG);
