// Configuración de la presentación.
window.PRESENTACION = {
  // Carpeta de Drive (pública con enlace). Se usa el .pptx modificado más recientemente.
  carpetaId: "1SCbpa_15CcrqFd78lb9fSyuxnvwG-2oW",
  // Clave de API de Google (Drive API v3, restringida a deetsiadi.com). Sin ella la página
  // muestra la copia incluida en el repositorio y NO detecta archivos nuevos.
  apiKey: "",
  // Copia de respaldo incluida en el repositorio.
  respaldo: "pantalla-exterior.pptx",
  // Segundos entre comprobaciones de la carpeta.
  sondeoSeg: 15,
  // Segundos por diapositiva (0 = sin pase automático).
  pasoSeg: 8
};
