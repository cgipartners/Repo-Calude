/* =====================================================================
   CGI PARTNERS · BOTÓN FLOTANTE DE CONTACTO (todas las páginas)
   Siempre visible: computadora, tableta y celular; también sobre el folleto,
   los servicios desplegados y los formularios. Los datos salen de assets/config.js.
   Se usa en: index, certificación, pagos, privacidad y folleto.
   ===================================================================== */
(function () {
  if (window.__cgiFlotante) return; window.__cgiFlotante = true;
  // Carpeta raíz del sitio según dónde está este archivo (sirve también desde folleto/)
  var yo = document.currentScript && document.currentScript.src, raiz = yo ? yo.replace(/assets\/contacto-flotante\.js.*$/, "") : "";
  var C = (window.CGI_CONFIG && window.CGI_CONFIG.contacto) || {          // respaldo si la página no carga config.js
    telefonoGeneral: "+507 6364-8769", whatsappGeneral: "50763648769", correoGeneral: "admin@cgipartners-pa.com",
    socios: [{ corto: "Fernando Cota", rol: "Socio fundador", telefono: "+507 6311-8151", whatsapp: "50763118151" },
             { corto: "Liliana Gómez", rol: "Socia", telefono: "+507 6677-6938", whatsapp: "50766776938" }]
  };
  var T = function (t) { return window.CGI_T ? window.CGI_T(t) : t; };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var msg = encodeURIComponent("Hola, me gustaría recibir información sobre los servicios de CGI Partners.");
  var wa = function (n) { return "https://wa.me/" + n + "?text=" + msg; };
  var I = {
    wa: '<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/>',
    tel: '<path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"/>',
    mail: '<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'
  };
  // Ícono relleno estilo WhatsApp (globo con teléfono, blanco) para el botón principal (2026-11-29, referencia del usuario)
  var waLogo = '<svg class="cf-logo" viewBox="0 0 32 32" aria-hidden="true"><path fill="#fff" d="M16 3C8.8 3 3 8.6 3 15.6c0 2.5.8 4.9 2.1 6.9L3.5 29l6.7-1.7c1.8 1 3.8 1.5 5.8 1.5 7.2 0 13-5.6 13-12.6S23.2 3 16 3zm0 23.4c-1.8 0-3.6-.5-5.1-1.4l-.4-.2-4 1 1-3.8-.3-.4c-1.1-1.7-1.7-3.6-1.7-5.6C5.5 10 10.2 5.5 16 5.5S26.5 10 26.5 15.6 21.8 26.4 16 26.4z"/>' +
    '<path fill="#fff" d="M21.8 18.9c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2-.2.3-.8 1-1 1.2-.2.2-.4.2-.7.1-.3-.2-1.4-.5-2.6-1.6-1-.9-1.6-1.9-1.8-2.2-.2-.3 0-.5.1-.7l.5-.6c.2-.2.2-.3.3-.6.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.8s1.2 3.2 1.4 3.5c.2.2 2.4 3.6 5.8 5 2.9 1.1 3.4.9 4.1.8.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.4.2-1.5-.1-.2-.3-.3-.6-.4z"/></svg>';
  var svg = function (n) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + I[n] + '</svg>'; };
  var ruta = function (u) { try { return raiz && !/^(data:|https?:|\/)/.test(u) ? new URL(u, raiz).href : u; } catch (e) { return u; } };
  var foto = function (s) { return s.foto ? '<img src="' + esc(ruta(s.foto)) + '" alt="" width="40" height="40">' : '<span class="cf-ini">' + esc(s.corto.charAt(0)) + '</span>'; };

  var css = '#cf{position:fixed;right:20px;bottom:20px;z-index:10050;font-family:"Plus Jakarta Sans","Segoe UI",system-ui,sans-serif;transition:bottom .3s}' +
    
    /* 2026-11-29 (pedido del usuario): botón brillante y llamativo en todas las páginas, con el "!" siempre integrado.
       Verde WhatsApp luminoso + destello que cruza el botón + resplandor + aura roja que pulsa y descansa. */
    '#cf-btn{width:64px;height:64px;border-radius:50%;border:0;background:radial-gradient(circle at 35% 30%,#4AE884 0%,#25D366 55%,#1DB954 100%);color:#fff;display:grid;place-items:center;cursor:pointer;' +
      'box-shadow:0 0 0 3px #fff,0 0 22px 4px rgba(37,211,102,.55),0 14px 30px -8px rgba(18,140,74,.8);position:relative;overflow:visible;transition:transform .25s;animation:cfBrillo 3s ease-in-out infinite}' +
    '@keyframes cfBrillo{0%,100%{box-shadow:0 0 0 3px #fff,0 0 16px 2px rgba(37,211,102,.45),0 14px 30px -8px rgba(18,140,74,.8)}50%{box-shadow:0 0 0 3px #fff,0 0 30px 9px rgba(37,211,102,.75),0 14px 30px -8px rgba(18,140,74,.8)}}' +
    '#cf-btn:hover{transform:scale(1.08)}#cf-btn svg{width:32px;height:32px;position:relative;z-index:1}#cf-btn .cf-logo{width:38px;height:38px;filter:drop-shadow(0 1px 1px rgba(0,0,0,.18))}' +
    '#cf-luz{position:absolute;inset:0;border-radius:50%;overflow:hidden;pointer-events:none}' +
    '#cf-luz::before{content:"";position:absolute;top:-20%;bottom:-20%;width:45%;left:-60%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.75),transparent);transform:skewX(-20deg);animation:cfDestello 4s ease-in-out infinite}' +
    '@keyframes cfDestello{0%,55%{left:-60%}80%,100%{left:130%}}' +
    '#cf-btn::before,#cf-btn::after{content:"";position:absolute;inset:-3px;border-radius:50%;border:3px solid rgba(232,48,48,.85);opacity:0;pointer-events:none;animation:cfOnda 4s ease-out infinite}' +
    '#cf-btn::after{animation-delay:.6s}' +
    '@keyframes cfOnda{0%{transform:scale(1);opacity:.9}30%{transform:scale(1.6);opacity:0}100%{transform:scale(1.6);opacity:0}}' +
    '#cf-aviso{position:absolute;top:-5px;right:-5px;z-index:2;width:24px;height:24px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#FF6B6B,#D91E1E);color:#fff;font:900 15px/24px system-ui,sans-serif;text-align:center;box-shadow:0 0 0 2px #fff,0 0 12px rgba(230,40,40,.7);pointer-events:none;animation:cfLatido 2s 1s ease-in-out infinite}' +   /* siempre visible: sin animación de entrada desde tamaño cero */
    '@keyframes cfPop{from{transform:scale(0)}to{transform:scale(1)}}' +
    '@keyframes cfLatido{0%,70%,100%{transform:scale(1)}80%{transform:scale(1.22)}90%{transform:scale(.95)}}' +
    '#cf-burbuja{position:absolute;right:72px;bottom:12px;white-space:nowrap;background:#fff;color:#1F273B;border:1px solid #E6E1D4;border-radius:999px;padding:9px 14px 9px 16px;font-size:14px;font-weight:600;box-shadow:0 14px 30px -14px rgba(20,26,40,.45);cursor:pointer;display:flex;align-items:center;gap:8px;opacity:0;transform:translateX(8px);visibility:hidden;transition:opacity .35s,transform .35s,visibility .35s}' +
    '#cf-burbuja.ver{opacity:1;transform:none;visibility:visible}#cf-burbuja i{width:8px;height:8px;border-radius:50%;background:#1E8E57;flex:none}' +
    '#cf-burbuja::after{content:"";position:absolute;right:-6px;top:50%;width:10px;height:10px;background:#fff;border-right:1px solid #E6E1D4;border-top:1px solid #E6E1D4;transform:translateY(-50%) rotate(45deg)}' +
    '#cf.abierto #cf-aviso,#cf.abierto #cf-burbuja,#cf.abierto #cf-luz{display:none}' +
    '#cf.abierto #cf-btn{background:#1F273B;animation:none;box-shadow:0 12px 28px -8px rgba(20,26,40,.6)}#cf.abierto #cf-btn::before,#cf.abierto #cf-btn::after{display:none}' +
    '@media (max-width:899px){#cf-burbuja{display:none}}' +
    '#cf-pop{position:absolute;right:0;bottom:72px;width:300px;max-width:calc(100vw - 32px);max-height:calc(100vh - 120px);overflow:auto;background:#fff;border-radius:18px;box-shadow:0 30px 60px -20px rgba(20,26,40,.5);border:1px solid #E6E1D4;transform-origin:bottom right;transform:scale(.92);opacity:0;visibility:hidden;transition:all .22s}' +
    '#cf.abierto #cf-pop{transform:none;opacity:1;visibility:visible}' +
    '#cf-pop .cf-cab{background:#1F273B;color:#fff;padding:14px 18px}#cf-pop .cf-cab b{display:block;font-size:15.5px}#cf-pop .cf-cab small{color:#B9C1D3;font-size:12.5px}' +
    '#cf-pop a{display:flex;gap:12px;align-items:center;padding:11px 16px;min-height:56px;text-decoration:none;border-bottom:1px solid #EEE9DD;color:#1F273B;transition:background .2s}' +
    '#cf-pop a:last-child{border-bottom:0}#cf-pop a:hover,#cf-pop a:focus-visible{background:#F7F5EF;outline:none}' +
    '#cf-pop a b{display:block;font-size:14.5px}#cf-pop a small{display:block;color:#5A6275;font-size:12.5px}' +
    '#cf-pop .cf-ico{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;flex:none;background:#E3F4F1;color:#1E8E57}#cf-pop .cf-ico svg{width:20px;height:20px}' +
    '#cf-pop .cf-ico--n{background:#EAF1FB;color:#1F273B}' +
    '#cf-pop img,#cf-pop .cf-ini{width:40px;height:40px;border-radius:50%;object-fit:cover;border:2px solid #D9B44B;flex:none;display:grid;place-items:center;background:#FBF5E2;color:#1F273B;font-weight:700}' +
    '@media (max-width:640px){#cf{right:14px;bottom:14px}#cf-btn{width:56px;height:56px}#cf-pop{bottom:66px}}' +
    /* Quien pidió "reducir movimiento" ve el botón brillante y el "!" quietos, sin pulsos ni destellos */
    '@media (prefers-reduced-motion:reduce){#cf-btn,#cf-aviso,#cf-luz::before{animation:none}#cf-btn::before,#cf-btn::after{animation:none;opacity:0}#cf-burbuja{transition:none}}' +
    '@media (max-width:640px){#cf-btn{width:58px;height:58px}#cf-btn svg{width:29px;height:29px}}' +
    '@media print{#cf{display:none}}';

  function montar() {
    ["cf", "cf-estilos"].forEach(function (id) { var v = document.getElementById(id); if (v) v.remove(); });   // copia dibujada de antemano (archivo para el móvil): se rehace con sus clics
    var st = document.createElement("style"); st.id = "cf-estilos"; st.textContent = css; document.head.appendChild(st);
    var socios = (C.socios || []).map(function (s) {
      return '<a href="' + wa(s.whatsapp) + '" target="_blank" rel="noopener noreferrer">' + foto(s) + '<span><b>' + esc(s.corto) + '</b><small>' + esc(T(s.rol)) + ' · WhatsApp ' + esc(s.telefono) + '</small></span></a>';
    }).join("");
    var d = document.createElement("div"); d.id = "cf";
    d.innerHTML = '<div id="cf-pop" role="dialog" aria-label="' + esc(T("Contactar a CGI Partners")) + '">' +
      '<div class="cf-cab"><b>' + esc(T("¿Cómo desea contactarnos?")) + '</b><small>' + esc(T("Respuesta directa de nuestro equipo")) + '</small></div>' +
      '<a href="' + wa(C.whatsappGeneral || "50763648769") + '" target="_blank" rel="noopener noreferrer"><span class="cf-ico">' + svg("wa") + '</span><span><b>' + esc(T("WhatsApp general")) + '</b><small>' + esc(C.telefonoGeneral) + '</small></span></a>' +
      socios +
      '<a href="tel:' + String(C.telefonoGeneral).replace(/[^+\d]/g, "") + '"><span class="cf-ico cf-ico--n">' + svg("tel") + '</span><span><b>' + esc(T("Llamar")) + '</b><small>' + esc(C.telefonoGeneral) + '</small></span></a>' +
      '<a href="mailto:' + esc(C.correoGeneral) + '?subject=' + encodeURIComponent("Solicitud de información – CGI Partners") + '"><span class="cf-ico cf-ico--n">' + svg("mail") + '</span><span><b>' + esc(T("Correo")) + '</b><small>' + esc(C.correoGeneral) + '</small></span></a>' +
      '</div><button type="button" id="cf-burbuja" tabindex="-1" aria-hidden="true"><i></i>' + esc(T("¿Le ayudamos? Escríbanos")) + '</button>' +
      '<button id="cf-btn" type="button" aria-expanded="false" aria-controls="cf-pop" aria-label="' + esc(T("Contactar por WhatsApp, llamada o correo")) + '"><span id="cf-luz" aria-hidden="true"></span>' + waLogo + '</button>' +
      '<span id="cf-aviso" aria-hidden="true">!</span>';
    document.body.appendChild(d);
    var btn = document.getElementById("cf-btn"), burbuja = document.getElementById("cf-burbuja");
    // La señal "!" y la burbuja se muestran hasta que el visitante abre el menú una vez (se recuerda durante la visita)
    var visto = false; try { visto = sessionStorage.getItem("cf-visto") === "1"; } catch (e) {}
    if (visto) d.classList.add("visto");
    else {
      // Burbuja "¿Le ayudamos?": una sola vez, a los 6 s, durante 7 s; solo en pantallas anchas (en celular no tapa contenido)
      setTimeout(function () { if (!d.classList.contains("abierto")) { burbuja.classList.add("ver"); setTimeout(function () { burbuja.classList.remove("ver"); }, 7000); } }, 6000);
    }
    burbuja.addEventListener("click", function (e) { e.stopPropagation(); abrir(true); });
    function abrir(si) { d.classList.toggle("abierto", si); btn.setAttribute("aria-expanded", si); btn.innerHTML = '<span id="cf-luz" aria-hidden="true"></span>' + (si ? svg("x") : waLogo);
      if (si) { burbuja.classList.remove("ver"); d.classList.add("visto"); try { sessionStorage.setItem("cf-visto", "1"); } catch (e) {} } }
    btn.addEventListener("click", function (e) { e.stopPropagation(); abrir(!d.classList.contains("abierto")); });
    document.addEventListener("click", function (e) { if (!d.contains(e.target)) abrir(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && d.classList.contains("abierto")) { abrir(false); btn.focus(); } });
    // No tapar la barra inferior del celular ni el pie de los formularios abiertos
    function ajustar() {
      // Se sube lo justo para no tapar la barra inferior del celular ni el pie de un formulario abierto
      var base = innerWidth <= 640 ? 14 : 20, alto = base;
      var barra = document.getElementById("barraMovil");
      if (barra && barra.classList.contains("ver") && getComputedStyle(barra).display !== "none") alto = Math.max(alto, barra.offsetHeight + 10);   // altura final de la barra (sin esperar su animación)
      var modal = document.getElementById("modal");
      if (modal && modal.classList.contains("abierto")) {
        var pie = modal.querySelector(".modal__pie"), caja = modal.querySelector(".modal__caja");
        var r = (pie || caja).getBoundingClientRect(), cr = caja ? caja.getBoundingClientRect() : r;
        if (cr.right > innerWidth - 90 && r.bottom > innerHeight - 90) alto = Math.max(alto, innerHeight - r.top + 10);
      }
      d.style.bottom = Math.round(alto) + "px";
    }    addEventListener("scroll", ajustar, { passive: true }); addEventListener("resize", ajustar);
    if ("MutationObserver" in window) new MutationObserver(ajustar).observe(document.body, { attributes: true, subtree: true, attributeFilter: ["class"] });
    ajustar();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", montar); else montar();
})();
