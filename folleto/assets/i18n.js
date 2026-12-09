/**
 * CGI Partners · Motor de selector de idioma ES/EN, reutilizable entre páginas.
 * Extraído de index.html (que mantiene su propia copia para funcionar sola).
 *
 * Cada página que use este archivo debe definir, ANTES de este <script>:
 *   window.CGI_EN = { "texto en español": "English text", ... };
 *   window.CGI_EN_PAT = [ [regex, "reemplazo"], [regex, function(...){...}], ... ]; (opcional)
 *
 * Recorre todo el documento (texto visible y los atributos placeholder,
 * aria-label, alt y title) y lo traduce cuando el idioma activo es inglés,
 * incluyendo contenido insertado después por otros scripts (MutationObserver).
 * El idioma se guarda en localStorage y se puede forzar con ?lang=en / ?lang=es
 * en la URL. Los enlaces a otras páginas del sitio llevan el idioma
 * actual al hacer clic (incluidos los del folleto, que tienen su propio
 * diccionario).
 */
(function(){
  var KEY="cgi-lang", lang="es";
  try{var q=new URLSearchParams(location.search).get("lang");if(q==="en"||q==="es"){lang=q;localStorage.setItem(KEY,q)}else{lang=localStorage.getItem(KEY)||"es"}}catch(e){}
  var EN=window.CGI_EN||{}, PAT=window.CGI_EN_PAT||[];
  function norm(t){return t.replace(/\s+/g," ").trim()}
  function tr(t){var k=norm(t);if(!k)return null;if(Object.prototype.hasOwnProperty.call(EN,k))return EN[k];
    for(var i=0;i<PAT.length;i++){if(PAT[i][0].test(k))return k.replace(PAT[i][0],PAT[i][1])}return null}
  window.CGI_LANG=function(){return lang};
  window.CGI_T=function(t){if(lang!=="en")return t;var v=tr(t);return v===null?t:v};
  function marcar(){document.querySelectorAll("[data-lang]").forEach(function(b){b.setAttribute("aria-pressed",b.getAttribute("data-lang")===lang?"true":"false")})}
  document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-lang]");if(!b)return;var l=b.getAttribute("data-lang");if(l===lang)return;
    try{localStorage.setItem(KEY,l)}catch(err){}
    /* Si esta página está incrustada en una de las ventanas emergentes del sitio
       (certificación o folleto), no se puede navegar normalmente: se avisa al
       padre para que recargue la ventana con el nuevo idioma. */
    if(window.parent&&window.parent!==window){
      var fe; try{fe=window.frameElement}catch(err){fe=null}
      var tipo=fe&&fe.closest&&fe.closest("#visorCert")?"idioma-cert":fe&&fe.closest&&fe.closest("#visorFolleto")?"idioma-folleto":null;
      if(tipo){try{window.parent.postMessage({cgi:tipo},"*")}catch(err){}return}
    }
    var u=new URL(location.href);u.searchParams.delete("lang");if(l==="en")u.searchParams.set("lang","en");location.replace(u.toString())});
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",marcar);else marcar();
  /* Mantener el idioma al pasar entre páginas del sitio */
  document.addEventListener("click",function(e){if(lang!=="en")return;var a=e.target.closest&&e.target.closest("a[href]");if(!a)return;var h=a.getAttribute("href");
    if(!h||/^(https?:|mailto:|tel:|#|javascript:)/i.test(h)||!/\.html(#|$)/.test(h))return;var p=h.split("#");a.setAttribute("href",p[0]+(p[0].indexOf("?")<0?"?":"&")+"lang=en"+(p[1]?"#"+p[1]:""))},true);
  if(lang!=="en")return;
  document.documentElement.lang="en";
  function nodo(n){if(n.parentNode&&/^(SCRIPT|STYLE|TEXTAREA)$/.test(n.parentNode.nodeName))return;var v=tr(n.nodeValue);if(v!==null&&v!==norm(n.nodeValue)){var lead=n.nodeValue.match(/^\s*/)[0],tail=n.nodeValue.match(/\s*$/)[0];n.nodeValue=lead+v+tail}}
  var ATTR=["placeholder","aria-label","alt","title"];
  function el(e){for(var i=0;i<ATTR.length;i++){var a=ATTR[i];if(e.hasAttribute&&e.hasAttribute(a)){var v=tr(e.getAttribute(a));if(v!==null&&v!==e.getAttribute(a))e.setAttribute(a,v)}}}
  function recorrer(r){if(r.nodeType===3){nodo(r);return}if(r.nodeType!==1||/^(SCRIPT|STYLE)$/.test(r.nodeName))return;el(r);
    var w=document.createTreeWalker(r,5,null),n;while(n=w.nextNode()){if(n.nodeType===3)nodo(n);else el(n)}}
  var ocupado=false;
  function todo(){ocupado=true;var t=tr(document.title);if(t)document.title=t;if(document.body)recorrer(document.body);ocupado=false;marcar()}
  new MutationObserver(function(ms){if(ocupado)return;ocupado=true;ms.forEach(function(m){if(m.type==="characterData")nodo(m.target);else m.addedNodes.forEach(recorrer)});ocupado=false})
    .observe(document.documentElement,{childList:true,subtree:true,characterData:true});
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",todo);else todo();
})();
