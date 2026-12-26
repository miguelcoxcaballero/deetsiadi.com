(function () {
  "use strict";
  var C = window.PRESENTACION, lienzo = document.getElementById("lienzo"),
      msg = document.getElementById("msg"), estado = document.getElementById("estado");
  var actual = null, idx = 0, slides = [], temporizador = null, W = 960, H = 540, ocupado = false;

  function aviso(t) { msg.textContent = t || ""; msg.hidden = !t; }
  function ajustar() {
    var s = Math.min(innerWidth / W, innerHeight / H);
    lienzo.style.transform = "scale(" + s + ")";
  }
  addEventListener("resize", ajustar);

  function mostrar(i) {
    if (!slides.length) return;
    idx = (i + slides.length) % slides.length;
    slides.forEach(function (el, n) { el.style.display = n === idx ? "" : "none"; });
    reiniciarPase();
  }
  function reiniciarPase() {
    clearInterval(temporizador);
    if (C.pasoSeg > 0 && slides.length > 1)
      temporizador = setInterval(function () { mostrar(idx + 1); }, C.pasoSeg * 1000);
  }

  async function dibujar(buffer) {
    var tmp = document.createElement("div");
    tmp.style.cssText = "position:absolute;left:-99999px;top:0";
    document.body.appendChild(tmp);
    var prev = pptxPreview.init(tmp, { width: W, height: H, mode: "list" });
    try { await prev.preview(buffer); } catch (error) { tmp.remove(); throw error; }
    var wrap = tmp.querySelector(".pptx-preview-wrapper") || tmp;
    var hojas = Array.prototype.slice.call(wrap.children).filter(function (e) { return e.offsetHeight > 0 || e.style.height; });
    if (!hojas.length) { tmp.remove(); throw new Error("sin diapositivas"); }
    // Sustitución sin parpadeo: solo se cambia lo mostrado cuando el nuevo ya está listo.
    var w = parseFloat(hojas[0].style.width) || W, h = parseFloat(hojas[0].style.height) || H;
    var prevIdx = idx;
    lienzo.textContent = "";
    W = w; H = h;
    lienzo.style.width = W + "px"; lienzo.style.height = H + "px";
    hojas.forEach(function (e) { e.style.margin = "0"; lienzo.appendChild(e); });
    slides = hojas; tmp.remove();
    ajustar(); aviso("");
    mostrar(Math.min(prevIdx, slides.length - 1));
  }

  async function descargar(url) {
    var r = await fetch(url, { cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.arrayBuffer();
  }

  // Los commits automáticos de Actions no provocan otro despliegue de Pages.
  const base = 'https://raw.githubusercontent.com/miguelcoxcaballero/deetsiadi.com/main/presentacion/';
  const intranet = 'https://intranet.deetsiadi.com';
  // Con ?p=ID se muestra una presentación concreta. Sin él, la más reciente.
  const elegida = new URLSearchParams(location.search).get('p');
  const respaldo = elegida===null ? C.respaldo : 'archivos/'+elegida+'.pptx';
  async function indice() {
    if (elegida!==null && !/^[\w-]{10,}$/.test(elegida)) return null;
    const url = base+(elegida===null?'version.json':'archivos/indice.json')+'?t='+Math.floor(Date.now()/60000);
    const response = await fetch(url,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(8000)});
    if (!response.ok) throw Error('Sin índice');
    const datos = await response.json();
    return elegida===null ? datos : Object.hasOwn(datos,elegida) ? datos[elegida] : null;
  }
  function retirada() {
    clearInterval(temporizador);
    lienzo.textContent=''; slides=[]; actual=null; idx=0;
    informar('Presentación');
    aviso('Esta presentación todavía no está lista o se ha retirado. Aparecerá aquí en cuanto esté disponible.');
  }
  let canal, enDirecto = false;
  function informar(texto) {
    estado.textContent = texto;
    document.title = texto + ' | DEETSIADI';
  }
  async function comprobar() {
    if (ocupado || enDirecto) return;
    ocupado = true;
    try {
      const version = await indice();
      if (enDirecto) return;
      if (!version) { retirada(); return; }
      if (!/^[a-f0-9]{64}$/.test(version.sha256)) throw Error('Versión inválida');
      if (version.sha256 !== actual) {
        const buf = await descargar(base+respaldo+'?v='+version.sha256);
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',buf));
        if (Array.from(hash,n=>n.toString(16).padStart(2,'0')).join('')!==version.sha256) throw Error('Actualización en curso');
        if (enDirecto) return;
        await dibujar(buf);
        actual = version.sha256;
      }
      informar('Drive, '+new Date(version.modified).toLocaleString('es-ES',{timeZone:'Europe/Madrid'}));
    } catch (error) {
      if (!actual && !enDirecto) {
        try {
          const buf=await descargar(respaldo);
          if (enDirecto) return;
          await dibujar(buf);
          actual='local';
        } catch { aviso('No se pudo cargar la presentación. Volveremos a intentarlo.'); return; }
      }
      if (!enDirecto) informar('Última copia disponible');
    } finally { ocupado=false; }
  }

  // Solo se recibe el documento. La sesión de Google permanece en la intranet.
  if (location.hash==='#intranet' && window.opener) {
    canal = new MessageChannel();
    canal.port1.onmessage = async ({data})=>{
      if (data?.tipo==='desconectar') { enDirecto=false; comprobar(); return; }
      if (!(data?.pptx instanceof ArrayBuffer)) return;
      enDirecto=true;
      try {
        while(ocupado) await new Promise(resolve=>setTimeout(resolve,80));
        await dibujar(data.pptx);
        actual=data.version;
        informar('Drive en directo');
        canal.port1.postMessage({vista:actual});
      } catch {
        enDirecto=false;
        comprobar();
      }
    };
    window.opener.postMessage('presentacion-lista',intranet,[canal.port2]);
    setTimeout(comprobar,5000);
  } else comprobar();

  document.getElementById("ant").onclick = function () { mostrar(idx - 1); };
  document.getElementById("sig").onclick = function () { mostrar(idx + 1); };
  document.getElementById("pant").onclick = function () {
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  };
  addEventListener("keydown", function (e) {
    if (e.target.closest?.('button') && e.key===' ') return;
    if (e.key === "ArrowRight" || e.key === " ") mostrar(idx + 1);
    else if (e.key === "ArrowLeft") mostrar(idx - 1);
    else if (e.key === "f") document.getElementById("pant").click();
  });

  let ocultar;
  function controles() {
    document.body.classList.add('activo');
    clearTimeout(ocultar);
    ocultar=setTimeout(()=>document.body.classList.remove('activo'),2500);
  }
  addEventListener('pointermove',controles);
  addEventListener('pointerdown',controles);
  addEventListener('online',comprobar);
  setInterval(comprobar, Math.max(5, C.sondeoSeg) * 1000);
})();
