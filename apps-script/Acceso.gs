/**
 * ============================================================================
 * CLAVE DE ACCESO DEL PANEL
 * ============================================================================
 * Toda lectura o escritura de la Web App (panel, RTO, conductores y siniestros)
 * exige el parámetro ?clave=... en la URL. Code.gs lo controla al entrar a
 * doGet y doPost.
 *
 * La clave se guarda en las Propiedades del script, nunca en el código, porque
 * el repositorio es público. Mientras no exista una clave, no se entregan datos.
 *
 * Funciones para ejecutar a mano desde el editor:
 *   - generarClavePanel()  → crea una clave nueva (la anterior deja de servir)
 *                            y la muestra en el registro de ejecución.
 *   - verClavePanel()      → muestra la clave actual.
 * ============================================================================
 */
var CLAVE_PANEL_PROPIEDAD = 'CLAVE_PANEL';
var CLAVE_PANEL_LARGO = 16;

function generarClavePanel() {
  // Sin 0/O ni 1/I/L, para que se pueda dictar y copiar sin errores.
  var letras = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  var clave = '';
  while (clave.length < CLAVE_PANEL_LARGO) {
    // El UUID sale de un generador seguro; se descartan los valores que sesgarían el reparto.
    var hex = Utilities.getUuid().replace(/-/g, '');
    // Bytes 0-5 y 10-15: los del medio llevan bits fijos de versión y variante.
    var bytes = (hex.substring(0, 12) + hex.substring(20)).match(/../g);
    for (var i = 0; i < bytes.length && clave.length < CLAVE_PANEL_LARGO; i++) {
      var n = parseInt(bytes[i], 16);
      if (n < 248) clave += letras.charAt(n % letras.length);
    }
  }
  PropertiesService.getScriptProperties().setProperty(CLAVE_PANEL_PROPIEDAD, clave);
  verClavePanel();
}

function verClavePanel() {
  var clave = PropertiesService.getScriptProperties().getProperty(CLAVE_PANEL_PROPIEDAD);
  Logger.log(clave
    ? 'Clave del panel: ' + clave.match(/.{1,4}/g).join('-')
    : 'Todavía no hay clave. Ejecutá generarClavePanel().');
}

/** Devuelve null si la clave es correcta, o la respuesta de rechazo si no lo es. */
function rechazoPorClave_(e) {
  var esperada = PropertiesService.getScriptProperties().getProperty(CLAVE_PANEL_PROPIEDAD);
  var recibida = String((e && e.parameter && e.parameter.clave) || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (esperada && recibida === esperada) return null;

  return ContentService
    .createTextOutput(JSON.stringify({
      ok: false,
      code: 'CLAVE_REQUERIDA',
      error: esperada
        ? 'Falta la clave de acceso o es incorrecta.'
        : 'El panel todavía no tiene clave. Ejecutá generarClavePanel() en Apps Script.'
    }))
    .setMimeType(ContentService.MimeType.JSON);
}
