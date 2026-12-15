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
    await prev.preview(buffer);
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
    var r = await fetch(url, { cache: "no-store" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.arrayBuffer();
  }

  async function ultimo() {
    var q = "'" + C.carpetaId + "' in parents and trashed=false and (name contains '.pptx' or mimeType='application/vnd.openxmlformats-officedocument.presentationml.presentation')";
    var u = "https://www.googleapis.com/drive/v3/files?fields=files(id,name,modifiedTime,md5Checksum)&orderBy=modifiedTime%20desc&pageSize=1&supportsAllDrives=true&includeItemsFromAllDrives=true&q=" +
      encodeURIComponent(q) + "&key=" + encodeURIComponent(C.apiKey);
    var r = await fetch(u, { cache: "no-store" });
    if (!r.ok) throw new Error("Drive HTTP " + r.status);
    return (await r.json()).files[0] || null;
  }

  async function comprobar() {
    if (ocupado) return; ocupado = true;
    try {
      if (C.apiKey) {
        var f = await ultimo();
        if (!f) { if (!actual) aviso("No hay ningún PowerPoint en la carpeta."); return; }
        var firma = f.id + "|" + (f.md5Checksum || f.modifiedTime);
        if (firma !== actual) {
          var buf = await descargar("https://www.googleapis.com/drive/v3/files/" + f.id + "?alt=media&supportsAllDrives=true&key=" + encodeURIComponent(C.apiKey));
          await dibujar(buf); actual = firma;
          estado.textContent = f.name + " · " + new Date(f.modifiedTime).toLocaleString("es-ES");
        }
      } else if (!actual) {
        await dibujar(await descargar(C.respaldo)); actual = "respaldo";
        estado.textContent = "Copia local (sin conexión a Drive)";
      }
    } catch (e) {
      console.error(e);
      if (!actual && C.apiKey) {
        try { await dibujar(await descargar(C.respaldo)); actual = "respaldo"; estado.textContent = "Copia local (Drive no disponible)"; }
        catch (e2) { aviso("No se pudo cargar la presentación."); }
      }
    } finally { ocupado = false; }
  }

  document.getElementById("ant").onclick = function () { mostrar(idx - 1); };
  document.getElementById("sig").onclick = function () { mostrar(idx + 1); };
  document.getElementById("pant").onclick = function () {
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  };
  addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight" || e.key === " ") mostrar(idx + 1);
    else if (e.key === "ArrowLeft") mostrar(idx - 1);
    else if (e.key === "f") document.getElementById("pant").click();
  });

  comprobar();
  setInterval(comprobar, Math.max(5, C.sondeoSeg) * 1000);
})();
