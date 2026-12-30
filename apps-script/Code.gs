/**
 * ============================================================================
 * PANEL DE FLOTA MERCEDES-BENZ ATEGO — Google Apps Script Web App API (Code.gs)
 * ============================================================================
 *
 * ARQUITECTURA DE CONEXIÓN AUTOMÁTICA ENTRE LAS 2 PLANILLAS:
 * - Planilla Maestra (Documentación + Km/Service + Estado de Flota):
 *     ID: 1-7_oVBWSjl-7opbcGPUUhook96CA1rXx7Qpl8Bm3s1g
 * - Planilla Automática de Formularios Diarios de Conductores (pestaña "Checklists"):
 *     ID: 1UGvMd_SLmtNkALii9HODxHhrRebNHZPzOh56QGGT7hY
 *
 * FUNCIONAMIENTO AUTOMÁTICO:
 * - La pestaña `Sync Checklists` trae en vivo todas las cargas del formulario mediante un único
 *   `=IMPORTRANGE("1UGvMd_SLmtNkALii9HODxHhrRebNHZPzOh56QGGT7hY"; "Checklists!A1:BC5000")`.
 * - En `Estado de Flota`, cada camión filtra por su `Dominio` en `Sync Checklists`, ordena por
 *   `Timestamp` (fecha y hora exacta) descendente —tomando SIEMPRE la última fecha cargada—
 *   y completa automáticamente `OK` o `FALLA` en los 44 ítems (`Cols K..BB`).
 */

// ID del Google Sheet maestro
var SPREADSHEET_ID = '1-7_oVBWSjl-7opbcGPUUhook96CA1rXx7Qpl8Bm3s1g';

// ID del Google Sheet automático donde ingresan los formularios diarios de los conductores
var FORM_CHECKLIST_SPREADSHEET_ID = '1UGvMd_SLmtNkALii9HODxHhrRebNHZPzOh56QGGT7hY';
var FORM_CHECKLIST_TAB_NAME = 'Checklists';

var SHEET_NAMES = {
  POLIZAS: 'Fichas Pólizas',
  MECANICA: 'Estado de Flota',
  RESUMEN: 'Resumen',
  BASES_OPCIONAL: 'Bases',
  SYNC_CHECKLISTS: 'Sync Checklists',
  FUERA_SERVICIO: 'Fuera de Servicio',
  CONTROL_RTO: 'Control RTO',
  HISTORIAL_RTO: 'Historial RTO'
};

// Columnas de la pestaña "Control RTO" (seguimiento operativo de la RTO por camión)
var RTO_TRACKING_HEADERS = ['Dominio', 'MSJ enviado', 'Estado Mecánico', 'Enviado Taller', 'Enviado RTO', 'Observaciones', 'Últ. actualización'];
var RTO_TRACKING_KEYS = ['dominio', 'msjEnviado', 'estadoMecanico', 'enviadoTaller', 'enviadoRto', 'observaciones', 'updatedAt'];
var RTO_HISTORY_HEADERS = ['Fecha registro', 'Dominio', 'Venc. RTO anterior', 'Venc. RTO nuevo', 'Acción', 'Observaciones'];
// Columna RTO en "Fichas Pólizas" (M = 13, 1-based)
var FICHAS_RTO_COL = 13;

// Catálogo exacto de los 44 ítems del Checklist Diario de Conductores (Cols K..BB = índices 10..53)
var CHECKLIST_44_SCHEMA = [
  { key: 'sistema_frenos',          label: 'Sistema de Frenos',                aliases: [],                        col: 10 }, // K
  { key: 'fugas_aire_liquidos',     label: 'Fugas de Aire o Líquidos',         aliases: [],                        col: 11 }, // L
  { key: 'vigia',                   label: 'Vigía',                            aliases: [],                        col: 12 }, // M
  { key: 'espejos_retrovisores',    label: 'Espejos Retrovisores',             aliases: [],                        col: 13 }, // N
  { key: 'cabina',                  label: 'Cabina',                           aliases: ['Carrocería Cabina'],     col: 14 }, // O
  { key: 'estado_furgon',           label: 'Estado Furgón',                    aliases: [],                        col: 15 }, // P
  { key: 'patentes',                label: 'Patentes',                         aliases: [],                        col: 16 }, // Q
  { key: 'neumaticos',              label: 'Neumáticos delanteros y traseros', aliases: [],                        col: 17 }, // R
  { key: 'crique_llave',            label: 'Crique y llave',                   aliases: ['Crique y llave cruz'],   col: 18 }, // S
  { key: 'conos_reflectivos',       label: 'Conos reflectivos',                aliases: [],                        col: 19 }, // T
  { key: 'rueda_auxilio',           label: 'Rueda de auxilio',                 aliases: [],                        col: 20 }, // U
  { key: 'parabrisas',              label: 'Parabrisas',                       aliases: [],                        col: 21 }, // V
  { key: 'cerraduras_cabina',       label: 'Cerraduras cabina',                aliases: [],                        col: 22 }, // W
  { key: 'cerraduras_furgon',       label: 'Cerraduras furgón',                aliases: [],                        col: 23 }, // X
  { key: 'limpiaparabrisas',        label: 'Limpiaparabrisas',                 aliases: [],                        col: 24 }, // Y
  { key: 'insignia_empresa',        label: 'Insignia empresa y otras',         aliases: [],                        col: 25 }, // Z
  { key: 'paragolpes',              label: 'Paragolpes',                       aliases: [],                        col: 26 }, // AA
  { key: 'luces_posicion',          label: 'Luces de posición',                aliases: [],                        col: 27 }, // AB
  { key: 'luces_bajas',             label: 'Luces bajas',                      aliases: [],                        col: 28 }, // AC
  { key: 'luces_altas',             label: 'Luces altas',                      aliases: [],                        col: 29 }, // AD
  { key: 'senalizadores',           label: 'Señalizadores IZQ y DER',          aliases: [],                        col: 30 }, // AE
  { key: 'luces_retroceso',         label: 'Luces de retroceso',               aliases: [],                        col: 31 }, // AF
  { key: 'luces_freno',             label: 'Luces de freno',                   aliases: [],                        col: 32 }, // AG
  { key: 'luces_alto_ancho',        label: 'Luces de alto y ancho',            aliases: [],                        col: 33 }, // AH
  { key: 'cintas_reflectantes',     label: 'Cintas reflectantes',              aliases: [],                        col: 34 }, // AI
  { key: 'balizas',                 label: 'Balizas',                          aliases: [],                        col: 35 }, // AJ
  { key: 'luz_cabina',              label: 'Luz de cabina',                    aliases: [],                        col: 36 }, // AK
  { key: 'luces_tablero',           label: 'Luces de tablero',                 aliases: [],                        col: 37 }, // AL
  { key: 'butacas',                 label: 'Butacas',                          aliases: [],                        col: 38 }, // AM
  { key: 'desempanador',            label: 'Desempañador parabrisas',          aliases: [],                        col: 39 }, // AN
  { key: 'cinturones_seguridad',    label: 'Cinturones de seguridad',          aliases: [],                        col: 40 }, // AO
  { key: 'matafuegos_chk',          label: 'Matafuegos',                       aliases: [],                        col: 41 }, // AP
  { key: 'botiquin',                label: 'Botiquín',                         aliases: [],                        col: 42 }, // AQ
  { key: 'bocina',                  label: 'Bocina',                           aliases: [],                        col: 43 }, // AR
  { key: 'fajas_sujecion',          label: 'Fajas de sujeción de carros',      aliases: [],                        col: 44 }, // AS
  { key: 'separador',               label: 'Separador',                        aliases: [],                        col: 45 }, // AT
  { key: 'pala_hidraulica',         label: 'Pala hidráulica',                  aliases: [],                        col: 46 }, // AU
  { key: 'llave_comandos_pala',     label: 'Llave de comandos de pala',        aliases: [],                        col: 47 }, // AV
  { key: 'control_comando_pala',    label: 'Control de comando de pala',       aliases: [],                        col: 48 }, // AW
  { key: 'liquido_refrigerante',    label: 'Líquido refrigerante',             aliases: [],                        col: 49 }, // AX
  { key: 'liquido_hidraulico',      label: 'Líquido hidráulico',               aliases: [],                        col: 50 }, // AY
  { key: 'liquido_frenos',          label: 'Líquido de frenos',                aliases: [],                        col: 51 }, // AZ
  { key: 'aceite_motor',            label: 'Aceite de motor',                  aliases: [],                        col: 52 }, // BA
  { key: 'cabina_y_furgon',         label: 'Cabina y furgón',                  aliases: [],                        col: 53 }  // BB
];

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('Flota Atego')
      .addItem('Conectar y Configurar 44 Ítems Automáticos (Checklists)', 'aplicarChecklist44ItemsEnSheet')
      .addToUi();
  } catch (_) {}
}

/**
 * Endpoint HTTP GET principal (JSON / JSONP).
 * Lee exclusivamente hojas dentro del libro maestro (incluyendo `Sync Checklists` alimentada por IMPORTRANGE)
 * para no fallar nunca por permisos cruzados entre cuentas de Google en llamadas públicas Web App.
 */
function doGet(e) {
  var rechazo = rechazoPorClave_(e); // Acceso.gs
  if (rechazo) return rechazo;

  // Módulo Siniestros (Siniestros.gs): ?module=siniestros&action=list|files|fileContent|init
  if (e && e.parameter && e.parameter.module === 'siniestros') {
    return SiniestrosModule.handleGet(e);
  }
  // Módulo Conductores (Conductores.gs): ?module=conductores&action=list
  if (e && e.parameter && e.parameter.module === 'conductores') {
    return conductoresHandleGet_(e);
  }
  try {
    var payload = buildFleetPayload_();
    var jsonString = JSON.stringify(payload);

    if (e && e.parameter && e.parameter.callback) {
      var cb = String(e.parameter.callback).replace(/[^a-zA-Z0-9_$.]/g, '');
      return ContentService
        .createTextOutput(cb + '(' + jsonString + ');')
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }

    return ContentService
      .createTextOutput(jsonString)
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    var errorPayload = {
      ok: false,
      error: err && err.message ? err.message : String(err),
      generatedAt: new Date().toISOString()
    };
    return ContentService
      .createTextOutput(JSON.stringify(errorPayload))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function buildFleetPayload_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet() || (SPREADSHEET_ID ? SpreadsheetApp.openById(SPREADSHEET_ID) : null);
  if (!ss) {
    throw new Error('No se pudo abrir el Google Sheet maestro.');
  }
  var tz = ss.getSpreadsheetTimeZone() || Session.getScriptTimeZone() || 'America/Argentina/Buenos_Aires';

  var shPolizas = findSheetFlexible_(ss, [SHEET_NAMES.POLIZAS, 'Fichas Polizas', 'Fichas Póliza']);
  if (!shPolizas) {
    throw new Error('No se encontró la hoja "' + SHEET_NAMES.POLIZAS + '" en este Google Sheet.');
  }

  var shMecanica = findSheetFlexible_(ss, [SHEET_NAMES.MECANICA, 'Estado Flota', 'Mantenimiento']);
  var shResumen = findSheetFlexible_(ss, [SHEET_NAMES.RESUMEN]);
  var shBases = findSheetFlexible_(ss, [SHEET_NAMES.BASES_OPCIONAL, 'Asignación Bases', 'Asignacion Bases']);
  var shSyncChecklists = findSheetFlexible_(ss, [SHEET_NAMES.SYNC_CHECKLISTS, 'Checklists']);

  var params = readResumenParams_(shResumen);
  var externalBaseMap = readOptionalBasesSheet_(shBases);

  // 1. Leer Km/Service + estado desde "Estado de Flota"
  var mecanicaByDominio = readEstadoFlota_(shMecanica, tz);

  // 2. Superponer metadatos y última fecha exacta desde la pestaña espejo `Sync Checklists` (cuando IMPORTRANGE ya está activo)
  var checklistSyncActive = overlayLatestChecklistsFromSheet_(shSyncChecklists, mecanicaByDominio, tz);

  var units = readFichasPolizas_(shPolizas, mecanicaByDominio, externalBaseMap, tz);

  // 3. Lista manual de camiones fuera de servicio (pestaña opcional "Fuera de Servicio", col. A = Dominio)
  var fueraServicioManual = readFueraServicioList_(ss);

  // 4. Seguimiento de RTO (pestaña opcional "Control RTO")
  var rtoTracking = readRtoTracking_(ss);

  return {
    ok: true,
    schemaVersion: 'checklist-44-auto-sync-v5-rto',
    checklistSyncActive: checklistSyncActive,
    generatedAt: new Date().toISOString(),
    spreadsheetName: ss.getName(),
    timezone: tz,
    params: params,
    counts: {
      total: units.length,
      flotaPrincipal: units.filter(function (u) { return !u.esFleteBlanco; }).length,
      fletesBlanco: units.filter(function (u) { return u.esFleteBlanco; }).length
    },
    fueraServicioManual: fueraServicioManual,
    rtoTracking: rtoTracking,
    units: units
  };
}

/**
 * ============================================================================
 * LISTA MANUAL "FUERA DE SERVICIO"
 * Pestaña "Fuera de Servicio": A = Dominio, B = Agregado el. Fila 1 = encabezados.
 * Se edita desde el panel (botón "Fuera de servicio") o a mano en la planilla.
 * ============================================================================
 */
function readFueraServicioList_(ss) {
  var sh = findSheetFlexible_(ss, [SHEET_NAMES.FUERA_SERVICIO, 'Fuera Servicio', 'Fuera de servicio']);
  if (!sh) return null; // la pestaña todavía no existe: el panel usa su copia local
  var lastRow = sh.getLastRow();
  if (lastRow < 2) return [];
  var values = sh.getRange(2, 1, lastRow - 1, 1).getDisplayValues();
  var seen = {};
  var out = [];
  values.forEach(function (r) {
    var k = normalizeDominio_(r[0]);
    if (k && !seen[k]) {
      seen[k] = true;
      out.push(k);
    }
  });
  return out;
}

function writeFueraServicioList_(ss, dominios) {
  var sh = findSheetFlexible_(ss, [SHEET_NAMES.FUERA_SERVICIO, 'Fuera Servicio', 'Fuera de servicio']);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAMES.FUERA_SERVICIO);
  }

  // Conservar la fecha de alta de los que ya estaban
  var prevDates = {};
  var lastRow = sh.getLastRow();
  if (lastRow >= 2) {
    sh.getRange(2, 1, lastRow - 1, 2).getDisplayValues().forEach(function (r) {
      var k = normalizeDominio_(r[0]);
      if (k) prevDates[k] = r[1];
    });
  }

  var seen = {};
  var clean = [];
  (dominios || []).forEach(function (d) {
    var k = normalizeDominio_(d);
    if (k && !seen[k] && k.length <= 12) {
      seen[k] = true;
      clean.push(k);
    }
  });
  clean.sort();

  var today = Utilities.formatDate(new Date(), 'America/Argentina/Buenos_Aires', 'dd/MM/yyyy');
  var rows = [['Dominio', 'Agregado el']].concat(clean.map(function (k) {
    return [k, prevDates[k] || today];
  }));

  sh.clearContents();
  sh.getRange(1, 1, rows.length, 2).setNumberFormat('@').setValues(rows);
  sh.getRange(1, 1, 1, 2).setFontWeight('bold');
  sh.setFrozenRows(1);
  return clean;
}

/**
 * Endpoint HTTP POST (escritura). Body (text/plain JSON) con "action":
 *  - setFueraServicio  {dominios:[...]}                       → pestaña "Fuera de Servicio"
 *  - setRtoTracking    {dominio, fields:{msjEnviado,...}}      → pestaña "Control RTO"
 *  - importRtoTracking {rows:[{dominio, msjEnviado,...}], onlyIfEmpty}
 *  - registerRto       {dominio, nuevaFecha:'yyyy-MM-dd', accion, observaciones, resetSeguimiento}
 *                      → escribe la fecha en Fichas Pólizas!M (fuente de la app) + "Historial RTO"
 */
function doPost(e) {
  var rechazo = rechazoPorClave_(e); // Acceso.gs
  if (rechazo) return rechazo;

  // Módulo Siniestros (Siniestros.gs): body {module:'siniestros', action:'sync'|'updateCase'|'deleteCase'}
  // Va antes del lock del panel: usa su propio lock para no bloquear RTO / Fuera de servicio.
  try {
    var peek = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (peek && peek.module === 'siniestros') return SiniestrosModule.handlePost(e);
  } catch (ignore) {}

  var lock = LockService.getScriptLock();
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var ss = SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SPREADSHEET_ID);
    var result;
    lock.waitLock(20000);

    if (body.module === 'conductores') {
      // Módulo Conductores (Conductores.gs): action 'update' | 'add'
      result = conductoresHandlePost_(ss, body);
    } else if (body.action === 'setFueraServicio') {
      if (!Array.isArray(body.dominios) || body.dominios.length > 500) throw new Error('Lista inválida.');
      result = { fueraServicioManual: writeFueraServicioList_(ss, body.dominios) };
    } else if (body.action === 'setRtoTracking') {
      result = { tracking: upsertRtoTracking_(ss, body.dominio, body.fields || {}) };
    } else if (body.action === 'importRtoTracking') {
      if (!Array.isArray(body.rows) || body.rows.length > 500) throw new Error('Filas inválidas.');
      var count = 0;
      body.rows.forEach(function (row) {
        if (upsertRtoTracking_(ss, row.dominio, row, Boolean(body.onlyIfEmpty))) count++;
      });
      result = { imported: count };
    } else if (body.action === 'registerRto') {
      result = registerRto_(ss, body);
    } else {
      throw new Error('Acción no soportada.');
    }

    SpreadsheetApp.flush();
    result.ok = true;
    result.savedAt = new Date().toISOString();
    return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: err && err.message ? err.message : String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

/**
 * ============================================================================
 * CONTROL DE RTO
 * - La FECHA de vencimiento vive en "Fichas Pólizas" col. M (la misma que usa el panel de documentación).
 * - El seguimiento (mensaje, taller, envío a RTO, observaciones) vive en la pestaña "Control RTO".
 * - Cada renovación/corrección queda en "Historial RTO".
 * ============================================================================
 */
function getOrCreateSheet_(ss, name, headers) {
  var sh = findSheetFlexible_(ss, [name]);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function readRtoTracking_(ss) {
  var sh = findSheetFlexible_(ss, [SHEET_NAMES.CONTROL_RTO]);
  if (!sh || sh.getLastRow() < 2) return {};
  var values = sh.getRange(2, 1, sh.getLastRow() - 1, RTO_TRACKING_HEADERS.length).getDisplayValues();
  var out = {};
  values.forEach(function (r) {
    var k = normalizeDominio_(r[0]);
    if (!k) return;
    var obj = {};
    for (var i = 1; i < RTO_TRACKING_KEYS.length; i++) obj[RTO_TRACKING_KEYS[i]] = cleanStr_(r[i]);
    out[k] = obj;
  });
  return out;
}

function upsertRtoTracking_(ss, dominio, fields, onlyIfEmpty) {
  var key = normalizeDominio_(dominio);
  if (!key) throw new Error('Dominio inválido.');
  var sh = getOrCreateSheet_(ss, SHEET_NAMES.CONTROL_RTO, RTO_TRACKING_HEADERS);
  var lastRow = sh.getLastRow();
  var rowIdx = -1;
  var current = null;
  if (lastRow >= 2) {
    var data = sh.getRange(2, 1, lastRow - 1, RTO_TRACKING_HEADERS.length).getDisplayValues();
    for (var i = 0; i < data.length; i++) {
      if (normalizeDominio_(data[i][0]) === key) { rowIdx = i + 2; current = data[i]; break; }
    }
  }
  if (onlyIfEmpty && current) return null;

  var row = current ? current.slice() : [key, 'No', '', 'No', 'No', '', ''];
  for (var c = 1; c < RTO_TRACKING_KEYS.length - 1; c++) {
    var k = RTO_TRACKING_KEYS[c];
    if (fields.hasOwnProperty(k) && fields[k] !== undefined && fields[k] !== null) {
      row[c] = String(fields[k]).substring(0, 500);
    }
  }
  row[0] = key;
  row[RTO_TRACKING_KEYS.length - 1] = Utilities.formatDate(new Date(), 'America/Argentina/Buenos_Aires', 'dd/MM/yyyy HH:mm');

  if (rowIdx === -1) rowIdx = Math.max(lastRow, 1) + 1;
  sh.getRange(rowIdx, 1, 1, row.length).setNumberFormat('@').setValues([row]);

  var obj = {};
  for (var j = 1; j < RTO_TRACKING_KEYS.length; j++) obj[RTO_TRACKING_KEYS[j]] = row[j];
  return obj;
}

function registerRto_(ss, body) {
  var key = normalizeDominio_(body.dominio);
  if (!key) throw new Error('Dominio inválido.');
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(body.nuevaFecha || ''));
  if (!m) throw new Error('Fecha inválida (se espera AAAA-MM-DD).');
  var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  if (y < 2000 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) throw new Error('Fecha fuera de rango.');

  var sh = findSheetFlexible_(ss, [SHEET_NAMES.POLIZAS, 'Fichas Polizas', 'Fichas Póliza']);
  if (!sh) throw new Error('No se encontró la hoja de Fichas Pólizas.');
  var lastRow = sh.getLastRow();
  var colA = sh.getRange(1, 1, lastRow, 1).getDisplayValues();
  var targetRow = -1;
  for (var r = 2; r < colA.length; r++) {
    if (normalizeDominio_(colA[r][0]) === key) { targetRow = r + 1; break; }
  }
  if (targetRow === -1) throw new Error('El dominio ' + key + ' no está en Fichas Pólizas.');

  var cell = sh.getRange(targetRow, FICHAS_RTO_COL);
  var previous = cell.getDisplayValue();
  // Se escribe como texto dd/MM/yyyy: la planilla (locale es_AR) lo convierte en fecha real, sin corrimientos de zona horaria
  var dd = ('0' + d).slice(-2) + '/' + ('0' + mo).slice(-2) + '/' + y;
  cell.setValue(dd);
  SpreadsheetApp.flush();
  var nowDisplay = cell.getDisplayValue();
  var raw = cell.getValue();
  if (!(raw instanceof Date)) {
    // Fallback si la configuración regional no interpretó la fecha
    cell.setValue(new Date(y, mo - 1, d, 12, 0, 0));
    nowDisplay = cell.getDisplayValue();
  }

  var accion = cleanStr_(body.accion) || 'RTO renovada';
  var hist = getOrCreateSheet_(ss, SHEET_NAMES.HISTORIAL_RTO, RTO_HISTORY_HEADERS);
  hist.appendRow([
    Utilities.formatDate(new Date(), 'America/Argentina/Buenos_Aires', 'dd/MM/yyyy HH:mm'),
    key, previous, nowDisplay, accion, cleanStr_(body.observaciones).substring(0, 500)
  ]);

  var tracking = null;
  if (body.resetSeguimiento) {
    var f = { msjEnviado: 'No', enviadoTaller: 'No', enviadoRto: 'No' };
    if (body.observaciones !== undefined) f.observaciones = cleanStr_(body.observaciones);
    tracking = upsertRtoTracking_(ss, key, f);
  }

  var tz = ss.getSpreadsheetTimeZone() || 'America/Argentina/Buenos_Aires';
  var rawAfter = cell.getValue();
  return {
    dominio: key,
    row: targetRow,
    anterior: previous,
    rto: rawAfter instanceof Date ? Utilities.formatDate(rawAfter, tz, 'yyyy-MM-dd') : cleanStr_(nowDisplay),
    rtoDisplay: nowDisplay,
    tracking: tracking
  };
}

/**
 * ============================================================================
 * CONFIGURACIÓN AUTOMÁTICA EN 1 CLIC (CON DETECCIÓN DE SEPARADOR `;` vs `,`)
 * ============================================================================
 */
function aplicarChecklist44ItemsEnSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SPREADSHEET_ID);

  // PASO 1: Crear o actualizar la pestaña espejo "Sync Checklists"
  var shSync = ss.getSheetByName(SHEET_NAMES.SYNC_CHECKLISTS);
  if (!shSync) {
    shSync = ss.insertSheet(SHEET_NAMES.SYNC_CHECKLISTS, ss.getSheets().length);
  }
  if (shSync.getMaxColumns() < 55) {
    shSync.insertColumnsAfter(shSync.getMaxColumns(), 55 - shSync.getMaxColumns());
  }

  // Detectar automáticamente si el Google Sheet usa ";" (configuración regional Argentina/España) o "," (EE.UU.)
  var sep = ',';
  shSync.getRange('A1').setFormula('=IF(1=1,"OK","NO")');
  SpreadsheetApp.flush();
  if (shSync.getRange('A1').getDisplayValue() === '#ERROR!') {
    sep = ';';
  }

  shSync.clearContents();
  var targetImportFormula = '=IMPORTRANGE("' + FORM_CHECKLIST_SPREADSHEET_ID + '"' + sep + '"' + FORM_CHECKLIST_TAB_NAME + '!A1:BC5000")';
  shSync.getRange('A1').setFormula(targetImportFormula);

  // PASO 2: Configurar las 44 columnas (Cols K..BB) + Control (BC..BF) en "Estado de Flota"
  var sh = findSheetFlexible_(ss, [SHEET_NAMES.MECANICA, 'Estado Flota']);
  if (!sh) {
    throw new Error('No se encontró la hoja "Estado de Flota".');
  }

  var currentMaxCols = sh.getMaxColumns();
  var row2Headers = sh.getRange(2, 1, 1, currentMaxCols).getDisplayValues()[0];

  var summaryStartIdx = -1; // base 0
  for (var c = 10; c < row2Headers.length; c++) {
    var hNorm = normalizeAscii_(row2Headers[c]);
    if (hNorm.indexOf('cant.') === 0 || hNorm.indexOf('cant ') === 0 || hNorm === 'cantidad fallas') {
      summaryStartIdx = c;
      break;
    }
  }

  var targetSummaryIdx = 10 + CHECKLIST_44_SCHEMA.length; // 54 (Columna BC, 1-based = 55)

  if (summaryStartIdx !== -1 && summaryStartIdx < targetSummaryIdx) {
    var colsToAdd = targetSummaryIdx - summaryStartIdx;
    var insertAfterCol1Based = Math.max(11, summaryStartIdx);
    sh.insertColumnsAfter(insertAfterCol1Based, colsToAdd);
  } else if (sh.getMaxColumns() < 58) {
    sh.insertColumnsAfter(sh.getMaxColumns(), 58 - sh.getMaxColumns());
  }

  sh.getRange(1, 11, 1, 48).breakApart();

  var bannerChecklist = sh.getRange(1, 11, 1, 44);
  bannerChecklist.merge();
  bannerChecklist
    .setValue('CHECKLIST DIARIO AUTOMÁTICO DE CONDUCTORES — ÚLTIMA FECHA POR UNIDAD (OK / FALLA)')
    .setBackground('#1E293B')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle');

  var bannerControl = sh.getRange(1, 55, 1, 3);
  bannerControl.merge();
  bannerControl
    .setValue('CONTROL MECÁNICO')
    .setBackground('#0F172A')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle');

  var itemLabelsRow = CHECKLIST_44_SCHEMA.map(function (it) { return it.label; });
  var controlLabelsRow = ['Cant.\nFallas', 'Estado\nMecánico', 'Últ. Checklist y Comentarios', '_Orden_Sup'];
  var fullRow2 = itemLabelsRow.concat(controlLabelsRow);

  sh.getRange(2, 11, 1, fullRow2.length)
    .setValues([fullRow2])
    .setBackground('#334155')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setFontSize(9)
    .setWrap(true)
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle');

  sh.setColumnWidths(11, 44, 96);
  sh.setColumnWidth(55, 78);
  sh.setColumnWidth(56, 125);
  sh.setColumnWidth(57, 300);

  var lastDataRow = Math.max(sh.getLastRow(), 139);
  var colADisp = sh.getRange(3, 1, lastDataRow - 2, 2).getDisplayValues();

  var separatorRow = -1;
  for (var i = 0; i < colADisp.length; i++) {
    var rNum = i + 3;
    var joined = cleanStr_(colADisp[i][0] + ' ' + colADisp[i][1]);
    if (/fletes?\s+blanco/i.test(joined) && !looksLikePatente_(colADisp[i][0])) {
      separatorRow = rNum;
      break;
    }
  }

  if (separatorRow > 3) {
    sh.getRange(3, 11, separatorRow - 3, 44).clearContent().clearDataValidations().setHorizontalAlignment('center').setVerticalAlignment('middle').setFontWeight('bold');
    if (lastDataRow > separatorRow) {
      sh.getRange(separatorRow + 1, 11, lastDataRow - separatorRow, 44).clearContent().clearDataValidations().setHorizontalAlignment('center').setVerticalAlignment('middle').setFontWeight('bold');
    }
  } else {
    sh.getRange(3, 11, lastDataRow - 2, 44).clearContent().clearDataValidations().setHorizontalAlignment('center').setVerticalAlignment('middle').setFontWeight('bold');
  }

  var s = sep;
  for (var row = 3; row <= lastDataRow; row++) {
    if (row === separatorRow) continue;
    var domCell = cleanStr_(colADisp[row - 3][0]);
    if (!domCell) continue;

    // K{row}: expande horizontalmente los 44 ítems (K..BB) de la última fecha/hora cargada para ese Dominio
    var spill44Formula =
      '=IF($A' + row + '=""' + s + '""' + s +
      'IFERROR(INDEX(SORT(' +
      'FILTER(\'Sync Checklists\'!$K$2:$BB' + s + '\'Sync Checklists\'!$D$2:$D=$A' + row + ')' + s +
      'FILTER(\'Sync Checklists\'!$A$2:$A' + s + '\'Sync Checklists\'!$D$2:$D=$A' + row + ')' + s + 'FALSE' + s +
      'FILTER(ROW(\'Sync Checklists\'!$A$2:$A)' + s + '\'Sync Checklists\'!$D$2:$D=$A' + row + ')' + s + 'FALSE' +
      ')' + s + '1' + s + '0)' + s + '""))';
    sh.getRange(row, 11).setFormula(spill44Formula);

    // BC{row}: Cantidad de ítems en FALLA
    sh.getRange(row, 55)
      .setFormula('=COUNTIF(K' + row + ':BB' + row + s + '"FALLA")')
      .setNumberFormat('#,##0')
      .setHorizontalAlignment('center');

    // BD{row}: Estado Mecánico general
    sh.getRange(row, 56)
      .setFormula(
        '=IF(ISNUMBER(SEARCH("FUERA DE SERVICIO"' + s + 'BE' + row + '))' + s + '"FUERA DE SERVICIO"' + s +
        'IF(BC' + row + '>0' + s + '"CON FALLAS"' + s + 'IF(COUNTIF(K' + row + ':BB' + row + s + '"OK")>0' + s + '"OK"' + s + '"SIN CARGA")))'
      )
      .setHorizontalAlignment('center');

    // BE{row}: Resumen automático del último control (Resultado + Comentario del conductor + Chofer)
    var obsFormula =
      '=IF($A' + row + '=""' + s + '""' + s +
      'IFERROR(INDEX(SORT(' +
      'FILTER(\'Sync Checklists\'!$H$2:$H&IF(\'Sync Checklists\'!$J$2:$J=""' + s + '""' + s + '" — "&\'Sync Checklists\'!$J$2:$J)&" ("&\'Sync Checklists\'!$G$2:$G&")"' + s + '\'Sync Checklists\'!$D$2:$D=$A' + row + ')' + s +
      'FILTER(\'Sync Checklists\'!$A$2:$A' + s + '\'Sync Checklists\'!$D$2:$D=$A' + row + ')' + s + 'FALSE' + s +
      'FILTER(ROW(\'Sync Checklists\'!$A$2:$A)' + s + '\'Sync Checklists\'!$D$2:$D=$A' + row + ')' + s + 'FALSE' +
      ')' + s + '1' + s + '1)' + s + '""))';
    sh.getRange(row, 57).setFormula(obsFormula);

    if (separatorRow === -1 || row < separatorRow) {
      sh.getRange(row, 58).setFormula(
        '=IF(OR(J' + row + '="SERVICE VENCIDO"' + s + 'J' + row + '="PRÓX. SERVICE")' + s + 'ROUND(I' + row + s + '0)*1000+ROW()' + s + '"")'
      );
    }
  }

  var fullChecklistGridRange = sh.getRange(3, 11, lastDataRow - 2, 44);
  var estadoMecRange = sh.getRange(3, 56, lastDataRow - 2, 1);
  var existingRules = sh.getConditionalFormatRules();
  var keptRules = [];

  for (var er = 0; er < existingRules.length; er++) {
    var ruleRanges = existingRules[er].getRanges();
    var touchesAtoJ = ruleRanges.some(function (r) { return r.getColumn() <= 10; });
    if (touchesAtoJ) keptRules.push(existingRules[er]);
  }

  var ruleFalla = SpreadsheetApp.newConditionalFormatRule()
    .whenTextEqualTo('FALLA')
    .setBackground('#FEE2E2')
    .setFontColor('#B91C1C')
    .setBold(true)
    .setRanges([fullChecklistGridRange])
    .build();

  var ruleOk = SpreadsheetApp.newConditionalFormatRule()
    .whenTextEqualTo('OK')
    .setBackground('#DCFCE7')
    .setFontColor('#166534')
    .setBold(true)
    .setRanges([fullChecklistGridRange])
    .build();

  var ruleConFallas = SpreadsheetApp.newConditionalFormatRule()
    .whenTextEqualTo('CON FALLAS')
    .setBackground('#FEE2E2')
    .setFontColor('#B91C1C')
    .setBold(true)
    .setRanges([estadoMecRange])
    .build();

  var ruleEstadoOk = SpreadsheetApp.newConditionalFormatRule()
    .whenTextEqualTo('OK')
    .setBackground('#DCFCE7')
    .setFontColor('#166534')
    .setBold(true)
    .setRanges([estadoMecRange])
    .build();

  keptRules.push(ruleFalla, ruleOk, ruleConFallas, ruleEstadoOk);
  sh.setConditionalFormatRules(keptRules);

  SpreadsheetApp.flush();
  return 'OK (separador "' + sep + '"): Sync Checklists y 44 columnas dinámicas configuradas.';
}

/**
 * Lee directamente la pestaña espejo `Sync Checklists` (alimentada por IMPORTRANGE)
 * y para cada Dominio selecciona SIEMPRE la fila con la fecha/hora más actualizada.
 */
function overlayLatestChecklistsFromSheet_(shChecklists, mecanicaMap, tz) {
  if (!shChecklists) return false;
  var lastRow = shChecklists.getLastRow();
  var lastCol = shChecklists.getLastColumn();
  if (lastRow < 2 || lastCol < 4) return false;

  var rawValues = shChecklists.getRange(1, 1, lastRow, lastCol).getValues();
  var dispValues = shChecklists.getRange(1, 1, lastRow, lastCol).getDisplayValues();
  var headers = dispValues[0] || [];

  var firstCellStr = cleanStr_(headers[0]);
  if (!firstCellStr || /^#(REF|ERROR|N\/A|LOADING)/i.test(firstCellStr)) {
    return false;
  }

  var tsCol = findExactOrContainsCol_(headers, ['timestamp', 'marca temporal']);
  var fechaCol = findExactOrContainsCol_(headers, ['fecha']);
  var domCol = findExactOrContainsCol_(headers, ['patente', 'dominio', 'movil', 'unidad']);
  var choferCol = findExactOrContainsCol_(headers, ['realizado por', 'conductor', 'chofer']);
  var resultadoCol = findExactOrContainsCol_(headers, ['resultado general', 'resultado']);
  var comentariosCol = findExactOrContainsCol_(headers, ['comentarios', 'observaciones']);
  var itemsConFallaCol = findExactOrContainsCol_(headers, ['items con falla', 'items con fallas']);

  if (domCol === -1) return false;

  var headerNormToCol = {};
  for (var c = 0; c < headers.length; c++) {
    var hn = normalizeAscii_(headers[c]);
    if (hn && headerNormToCol[hn] === undefined) {
      headerNormToCol[hn] = c;
    }
  }

  var itemColMapping = CHECKLIST_44_SCHEMA.map(function (spec) {
    var candidates = [spec.label].concat(spec.aliases || []);
    var foundIdx = -1;
    for (var i = 0; i < candidates.length; i++) {
      var cn = normalizeAscii_(candidates[i]);
      if (headerNormToCol[cn] !== undefined) {
        foundIdx = headerNormToCol[cn];
        break;
      }
    }
    return {
      key: spec.key,
      label: spec.label,
      aliases: spec.aliases || [],
      colIdx: foundIdx
    };
  });

  var latestByDominio = {};

  for (var r = 1; r < rawValues.length; r++) {
    var rowRaw = rawValues[r];
    var rowDisp = dispValues[r];
    var domKey = normalizeDominio_(rowDisp[domCol]);
    if (!domKey) continue;

    var tsMs = extractRowTimestampMs_(
      tsCol !== -1 ? rowRaw[tsCol] : null,
      tsCol !== -1 ? rowDisp[tsCol] : '',
      fechaCol !== -1 ? rowRaw[fechaCol] : null,
      fechaCol !== -1 ? rowDisp[fechaCol] : ''
    );

    var prev = latestByDominio[domKey];
    if (!prev || tsMs > prev.sortEpochMs || (tsMs === prev.sortEpochMs && r > prev.rowIndex)) {
      latestByDominio[domKey] = {
        sortEpochMs: tsMs,
        rowIndex: r,
        rowRaw: rowRaw,
        rowDisp: rowDisp
      };
    }
  }

  var matchedAny = false;
  var domKeys = Object.keys(latestByDominio);

  for (var d = 0; d < domKeys.length; d++) {
    var dk = domKeys[d];
    var rec = latestByDominio[dk];
    var rRaw = rec.rowRaw;
    var rDisp = rec.rowDisp;

    if (!mecanicaMap[dk]) {
      mecanicaMap[dk] = createEmptyMecanica_();
    }

    var checklistObj = {};
    var hasIndividualColsData = false;
    var fallasCount = 0;

    for (var k = 0; k < itemColMapping.length; k++) {
      var im = itemColMapping[k];
      if (im.colIdx !== -1 && im.colIdx < rDisp.length) {
        var normVal = normalizeChecklistValue_(rDisp[im.colIdx]);
        if (normVal) {
          hasIndividualColsData = true;
          checklistObj[im.key] = normVal;
        }
      }
    }

    if (!hasIndividualColsData && itemsConFallaCol !== -1) {
      var rawFallasListStr = cleanStr_(rDisp[itemsConFallaCol]);
      var failedTokens = splitPipeOrCommaTokens_(rawFallasListStr);
      var failedKeySet = {};

      for (var t = 0; t < failedTokens.length; t++) {
        var matchedKey = matchChecklistKeyByName_(failedTokens[t]);
        if (matchedKey) failedKeySet[matchedKey] = true;
      }

      for (var mIdx = 0; mIdx < CHECKLIST_44_SCHEMA.length; mIdx++) {
        var sk = CHECKLIST_44_SCHEMA[mIdx].key;
        checklistObj[sk] = failedKeySet[sk] ? 'FALLA' : 'OK';
      }
    }

    for (var cIdx = 0; cIdx < CHECKLIST_44_SCHEMA.length; cIdx++) {
      var cKey = CHECKLIST_44_SCHEMA[cIdx].key;
      if (/^FALLA\b/i.test(checklistObj[cKey] || '')) {
        fallasCount++;
      }
    }

    var fechaStr = fechaCol !== -1
      ? serializeDateOrStatusCell_(rRaw[fechaCol], rDisp[fechaCol], tz)
      : (tsCol !== -1 ? serializeDateOrStatusCell_(rRaw[tsCol], rDisp[tsCol], tz) : '');
    var choferStr = choferCol !== -1 ? cleanStr_(rDisp[choferCol]) : '';
    var resultadoStr = resultadoCol !== -1 ? cleanStr_(rDisp[resultadoCol]) : '';
    var comentStr = comentariosCol !== -1 ? cleanStr_(rDisp[comentariosCol]) : '';

    mecanicaMap[dk].hasData = true;
    mecanicaMap[dk].checklist = checklistObj;
    mecanicaMap[dk].rubros = checklistObj;
    mecanicaMap[dk].cantFallas = fallasCount;
    mecanicaMap[dk].cantArreglos = fallasCount;
    mecanicaMap[dk].estadoMantenimiento = fallasCount > 0 ? 'CON FALLAS' : 'OK';
    mecanicaMap[dk].ultChecklistFecha = fechaStr;
    mecanicaMap[dk].ultChecklistChofer = choferStr;
    mecanicaMap[dk].ultChecklistResultado = resultadoStr;
    mecanicaMap[dk].ultChecklistComentarios = comentStr;

    if (comentStr || resultadoStr) {
      var summaryParts = [];
      if (resultadoStr) summaryParts.push(resultadoStr);
      if (comentStr) summaryParts.push(comentStr);
      if (choferStr) summaryParts.push('Chofer: ' + choferStr);
      mecanicaMap[dk].observacionesMec = summaryParts.join(' — ');
    }

    matchedAny = true;
  }

  return matchedAny;
}

function extractRowTimestampMs_(tsRaw, tsDisp, fechaRaw, fechaDisp) {
  if (tsRaw instanceof Date && !isNaN(tsRaw.getTime())) return tsRaw.getTime();
  var parsedTs = parseArgentineDateTime_(tsDisp);
  if (parsedTs !== null) return parsedTs;

  if (fechaRaw instanceof Date && !isNaN(fechaRaw.getTime())) return fechaRaw.getTime();
  var parsedFecha = parseArgentineDateTime_(fechaDisp);
  if (parsedFecha !== null) return parsedFecha;

  return 0;
}

function parseArgentineDateTime_(str) {
  var s = cleanStr_(str);
  if (!s) return null;
  var m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
  if (m) {
    var dd = parseInt(m[1], 10);
    var mm = parseInt(m[2], 10);
    var yyyy = parseInt(m[3], 10);
    if (yyyy < 100) yyyy += 2000;
    var hh = m[4] ? parseInt(m[4], 10) : 0;
    var mi = m[5] ? parseInt(m[5], 10) : 0;
    var ss = m[6] ? parseInt(m[6], 10) : 0;
    var dt = new Date(yyyy, mm - 1, dd, hh, mi, ss);
    if (!isNaN(dt.getTime())) return dt.getTime();
  }
  var iso = Date.parse(s);
  return isNaN(iso) ? null : iso;
}

function splitPipeOrCommaTokens_(text) {
  if (!text) return [];
  var sep = text.indexOf('|') !== -1 ? /\s*\|\s*/ : /\s*,\s*/;
  return String(text).split(sep).map(cleanStr_).filter(Boolean);
}

function matchChecklistKeyByName_(itemName) {
  var target = normalizeAscii_(itemName);
  if (!target) return '';
  for (var i = 0; i < CHECKLIST_44_SCHEMA.length; i++) {
    var spec = CHECKLIST_44_SCHEMA[i];
    if (normalizeAscii_(spec.label) === target) return spec.key;
    var aliases = spec.aliases || [];
    for (var a = 0; a < aliases.length; a++) {
      if (normalizeAscii_(aliases[a]) === target) return spec.key;
    }
  }
  return '';
}

function readResumenParams_(shResumen) {
  var params = {
    docAlertDays: 30,
    serviceIntervalKm: 15000,
    serviceAlertKm: 2000,
    kmControlAlertDays: 30
  };

  if (!shResumen) return params;

  try {
    var f33 = parseNumber_(shResumen.getRange('F33').getValue());
    if (f33 !== null && f33 > 0 && f33 <= 365) params.docAlertDays = f33;
  } catch (_) {}

  try {
    var b104 = parseNumber_(shResumen.getRange('B104').getValue());
    if (b104 !== null && b104 >= 1000) params.serviceIntervalKm = b104;
  } catch (_) {}

  try {
    var f104 = parseNumber_(shResumen.getRange('F104').getValue());
    if (f104 !== null && f104 > 0) {
      params.serviceAlertKm = f104;
    } else {
      var f119 = parseNumber_(shResumen.getRange('F119').getValue());
      if (f119 !== null && f119 > 0) params.serviceAlertKm = f119;
    }
  } catch (_) {}

  try {
    var h104 = parseNumber_(shResumen.getRange('H104').getValue());
    if (h104 !== null && h104 > 0 && h104 <= 365) params.kmControlAlertDays = h104;
  } catch (_) {}

  return params;
}

function readOptionalBasesSheet_(shBases) {
  var map = {};
  if (!shBases) return map;
  var lastRow = shBases.getLastRow();
  if (lastRow < 2) return map;

  var values = shBases.getRange(2, 1, lastRow - 1, 3).getDisplayValues();
  for (var i = 0; i < values.length; i++) {
    var domKey = normalizeDominio_(values[i][0]);
    var baseVal = normalizeBaseName_(values[i][1]);
    if (domKey && baseVal) map[domKey] = baseVal;
  }
  return map;
}

function readFichasPolizas_(sh, mecanicaMap, externalBaseMap, tz) {
  var lastRow = sh.getLastRow();
  var lastCol = Math.max(sh.getLastColumn(), 30);
  if (lastRow < 3) return [];

  var rawValues = sh.getRange(1, 1, lastRow, lastCol).getValues();
  var dispValues = sh.getRange(1, 1, lastRow, lastCol).getDisplayValues();

  var dynamicBaseColIdx = findColumnIndexByHeader_(dispValues.slice(0, 2), ['base', 'sucursal', 'sede', 'planta', 'deposito', 'depósito']);

  var docColumns = [
    { key: 'rto',          col: 12 },
    { key: 'senasa',       col: 13 },
    { key: 'rptc',         col: 14 },
    { key: 'sust_alim',    col: 15 },
    { key: 'desinfeccion', col: 16 },
    { key: 'berisso',      col: 17 },
    { key: 'canuelas',     col: 18 },
    { key: 'fcio_varela',  col: 19 },
    { key: 'guamini',      col: 20 },
    { key: 'rojas',        col: 21 },
    { key: 'san_vicente',  col: 22 },
    { key: 'berazategui',  col: 23 },
    { key: 'reba',         col: 24 },
    { key: 'matafuegos',   col: 25 }
  ];

  var units = [];
  var isFleteBlancoSection = false;
  var currentSectionBase = '';

  for (var r = 2; r < rawValues.length; r++) {
    var rowRaw = rawValues[r];
    var rowDisp = dispValues[r];
    var sheetRowNumber = r + 1;

    var colADisp = cleanStr_(rowDisp[0]);
    var joinedFirstCols = cleanStr_([rowDisp[0], rowDisp[1], rowDisp[2]].join(' '));

    if (!joinedFirstCols && !cleanStr_(rowDisp[9]) && !cleanStr_(rowDisp[29])) continue;

    if (/fletes?\s+blanco|terceros/i.test(joinedFirstCols) && !looksLikePatente_(colADisp)) {
      isFleteBlancoSection = true;
      continue;
    }
    if (/^(base\s+)?la\s+plata$/i.test(colADisp)) {
      currentSectionBase = 'La Plata';
      continue;
    }
    if (/^(base\s+)?moreno$/i.test(colADisp)) {
      currentSectionBase = 'Moreno';
      continue;
    }

    if (!colADisp || /^dominio$/i.test(colADisp) || /^total/i.test(colADisp)) continue;

    var dominioKey = normalizeDominio_(colADisp);
    var mec = mecanicaMap[dominioKey] || null;

    var baseRaw = '';
    if (dynamicBaseColIdx !== -1) baseRaw = cleanStr_(rowDisp[dynamicBaseColIdx]);
    if (!baseRaw && mec && mec.base) baseRaw = mec.base;
    if (!baseRaw && externalBaseMap[dominioKey]) baseRaw = externalBaseMap[dominioKey];
    if (!baseRaw) baseRaw = inferBaseFromText_([rowDisp[6], rowDisp[8], rowDisp[29], currentSectionBase].join(' '));
    var normalizedBase = normalizeBaseName_(baseRaw);

    var documentos = {};
    documentos.seguro = serializeDateOrStatusCell_(rowRaw[10], rowDisp[10], tz);

    for (var d = 0; d < docColumns.length; d++) {
      var dc = docColumns[d];
      documentos[dc.key] = serializeDateOrStatusCell_(rowRaw[dc.col], rowDisp[dc.col], tz);
    }

    units.push({
      rowNumber: sheetRowNumber,
      dominio: colADisp.toUpperCase(),
      dominioKey: dominioKey,
      vehiculo: cleanStr_(rowDisp[1]) || (mec && mec.vehiculoFallback) || 'Mercedes-Benz Atego',
      modelo: cleanStr_(rowDisp[2]) || (mec && mec.modeloFallback) || '',
      nroMotor: cleanStr_(rowDisp[3]),
      chasis: cleanStr_(rowDisp[4]),
      tipo: cleanStr_(rowDisp[5]),
      uso: cleanStr_(rowDisp[6]),
      telefono: cleanStr_(rowDisp[7]),
      seguro: {
        ref: cleanStr_(rowDisp[8]),
        nroPoliza: cleanStr_(rowDisp[9]),
        vencimiento: documentos.seguro,
        tomador: cleanStr_(rowDisp[11])
      },
      documentos: documentos,
      controlSheet: {
        docsVencidos: parseNumber_(rowRaw[26]),
        proxAVencer: parseNumber_(rowRaw[27]),
        estadoDocumentacion: cleanStr_(rowDisp[28])
      },
      observacionesDoc: cleanStr_(rowDisp[29]),
      base: normalizedBase || '',
      esFleteBlanco: isFleteBlancoSection,
      grupo: isFleteBlancoSection ? 'Fletes BLANCO' : 'Flota Principal',
      mecanica: mec || createEmptyMecanica_()
    });
  }

  return units;
}

function readEstadoFlota_(sh, tz) {
  var map = {};
  if (!sh) return map;

  var lastRow = sh.getLastRow();
  var lastCol = Math.max(sh.getLastColumn(), 30);
  if (lastRow < 2) return map;

  var rawValues = sh.getRange(1, 1, lastRow, lastCol).getValues();
  var dispValues = sh.getRange(1, 1, lastRow, lastCol).getDisplayValues();

  var headerRow = dispValues[1] || [];
  var headerNormToCol = {};
  for (var c = 10; c < headerRow.length; c++) {
    var hNorm = normalizeAscii_(headerRow[c]);
    if (hNorm && headerNormToCol[hNorm] === undefined) {
      headerNormToCol[hNorm] = c;
    }
  }

  var isNew44Layout = normalizeAscii_(headerRow[10]) === normalizeAscii_('Sistema de Frenos');

  var resolvedChecklistCols = CHECKLIST_44_SCHEMA.map(function (spec) {
    var targetNorm = normalizeAscii_(spec.label);
    var colIdx = headerNormToCol[targetNorm];
    if (colIdx === undefined && isNew44Layout && spec.col < lastCol) {
      colIdx = spec.col;
    }
    return {
      key: spec.key,
      label: spec.label,
      colIdx: colIdx !== undefined ? colIdx : -1
    };
  });

  var cantColIdx = findColFromIndex_(headerRow, 10, ['cant. fallas', 'cant fallas', 'cantidad fallas']);
  var estadoColIdx = findColFromIndex_(headerRow, 10, ['estado mecanico', 'estado mantenimiento']);
  var obsColIdx = findColFromIndex_(headerRow, 10, ['ult. checklist', 'comentarios', 'observaciones']);
  var dynamicBaseColIdx = findColumnIndexByHeader_(dispValues.slice(0, 2), ['base', 'sucursal', 'sede', 'planta']);

  for (var r = 2; r < rawValues.length; r++) {
    var rowRaw = rawValues[r];
    var rowDisp = dispValues[r];

    var domDisp = cleanStr_(rowDisp[0]);
    if (!domDisp || /^dominio$/i.test(domDisp)) continue;
    if (/fletes?\s+blanco/i.test(domDisp + ' ' + cleanStr_(rowDisp[1])) && !looksLikePatente_(domDisp)) continue;

    var domKey = normalizeDominio_(domDisp);
    if (!domKey) continue;

    var checklist = {};
    var fallasComputed = 0;

    for (var i = 0; i < resolvedChecklistCols.length; i++) {
      var rc = resolvedChecklistCols[i];
      var cellVal = rc.colIdx !== -1 ? normalizeChecklistValue_(rowDisp[rc.colIdx]) : '';
      checklist[rc.key] = cellVal;
      if (/^FALLA\b/i.test(cellVal)) fallasComputed++;
    }

    var kmActualParsed = parseNumber_(rowRaw[3] !== '' ? rowRaw[3] : rowDisp[3]);
    var fechaUltCtrl = serializeDateOrStatusCell_(rowRaw[4], rowDisp[4], tz);
    var estadoSrvDisp = cleanStr_(rowDisp[9]);

    if ((kmActualParsed === 0 && /sin\s*datos/i.test(estadoSrvDisp)) || /^1899-|^1900-/.test(fechaUltCtrl)) {
      if (kmActualParsed === 0) kmActualParsed = null;
      if (/^1899-|^1900-/.test(fechaUltCtrl)) fechaUltCtrl = '';
    }

    var cantSheet = cantColIdx !== -1 ? parseNumber_(rowRaw[cantColIdx]) : null;
    var estadoMecDisp = estadoColIdx !== -1 ? cleanStr_(rowDisp[estadoColIdx]) : (fallasComputed > 0 ? 'CON FALLAS' : 'OK');
    var obsMecDisp = obsColIdx !== -1 ? cleanStr_(rowDisp[obsColIdx]) : '';
    if (/^#(ERROR|REF|N\/A|NAME|VALUE)/i.test(estadoMecDisp)) estadoMecDisp = '';
    if (/^#(ERROR|REF|N\/A|NAME|VALUE)/i.test(obsMecDisp)) obsMecDisp = '';

    map[domKey] = {
      hasData: true,
      base: dynamicBaseColIdx !== -1 ? normalizeBaseName_(rowDisp[dynamicBaseColIdx]) : '',
      vehiculoFallback: cleanStr_(rowDisp[1]),
      modeloFallback: cleanStr_(rowDisp[2]),
      kmActual: kmActualParsed,
      fechaUltControl: fechaUltCtrl,
      kmRecorridosUltControl: parseNumber_(rowRaw[5] !== '' ? rowRaw[5] : rowDisp[5]),
      kmUltService: parseNumber_(rowRaw[6] !== '' ? rowRaw[6] : rowDisp[6]),
      proxServiceKm: parseNumber_(rowRaw[7] !== '' ? rowRaw[7] : rowDisp[7]),
      kmRestantesService: parseNumber_(rowRaw[8] !== '' ? rowRaw[8] : rowDisp[8]),
      estadoServiceSheet: estadoSrvDisp,
      checklist: checklist,
      rubros: checklist,
      cantFallas: cantSheet !== null ? cantSheet : fallasComputed,
      cantArreglos: cantSheet !== null ? cantSheet : fallasComputed,
      estadoMantenimiento: estadoMecDisp,
      observacionesMec: obsMecDisp,
      ultChecklistFecha: '',
      ultChecklistChofer: '',
      ultChecklistResultado: '',
      ultChecklistComentarios: ''
    };
  }

  return map;
}

function normalizeChecklistValue_(dispVal) {
  var s = cleanStr_(dispVal);
  if (!s || /^#/.test(s)) return '';
  if (/^falla\b/i.test(s)) {
    return s.length === 5 ? 'FALLA' : ('FALLA: ' + s.slice(5).replace(/^[\s:\-–]+/, ''));
  }
  if (/^ok\b/i.test(s)) {
    return 'OK';
  }
  return '';
}

function createEmptyMecanica_() {
  return {
    hasData: false,
    base: '',
    kmActual: null,
    fechaUltControl: '',
    kmUltService: null,
    proxServiceKm: null,
    kmRestantesService: null,
    estadoServiceSheet: 'SIN DATOS KM',
    checklist: {},
    rubros: {},
    cantFallas: 0,
    cantArreglos: 0,
    estadoMantenimiento: '',
    observacionesMec: '',
    ultChecklistFecha: '',
    ultChecklistChofer: '',
    ultChecklistResultado: '',
    ultChecklistComentarios: ''
  };
}

function serializeDateOrStatusCell_(rawVal, dispVal, tz) {
  if (rawVal instanceof Date && !isNaN(rawVal.getTime())) {
    return Utilities.formatDate(rawVal, tz, 'yyyy-MM-dd');
  }
  return cleanStr_(dispVal);
}

function findSheetFlexible_(ss, candidateNames) {
  var sheets = ss.getSheets();
  for (var c = 0; c < candidateNames.length; c++) {
    var exact = ss.getSheetByName(candidateNames[c]);
    if (exact) return exact;
  }
  for (var i = 0; i < sheets.length; i++) {
    var sName = normalizeAscii_(sheets[i].getName());
    for (var j = 0; j < candidateNames.length; j++) {
      if (sName === normalizeAscii_(candidateNames[j])) return sheets[i];
    }
  }
  return null;
}

function findExactOrContainsCol_(headerRow, keywords) {
  for (var k = 0; k < keywords.length; k++) {
    var kw = normalizeAscii_(keywords[k]);
    for (var c = 0; c < headerRow.length; c++) {
      if (normalizeAscii_(headerRow[c]) === kw) return c;
    }
  }
  return findColFromIndex_(headerRow, 0, keywords);
}

function findColFromIndex_(headerRow, startCol, keywords) {
  for (var c = startCol; c < headerRow.length; c++) {
    var cellNorm = normalizeAscii_(headerRow[c]);
    if (!cellNorm) continue;
    for (var k = 0; k < keywords.length; k++) {
      if (cellNorm === normalizeAscii_(keywords[k]) || cellNorm.indexOf(normalizeAscii_(keywords[k])) !== -1) {
        return c;
      }
    }
  }
  return -1;
}

function findColumnIndexByHeader_(headerRows, keywords) {
  for (var r = 0; r < headerRows.length; r++) {
    var row = headerRows[r] || [];
    for (var c = 0; c < row.length; c++) {
      var cellNorm = normalizeAscii_(row[c]);
      if (!cellNorm) continue;
      for (var k = 0; k < keywords.length; k++) {
        if (cellNorm === normalizeAscii_(keywords[k]) || cellNorm.indexOf('base') === 0) {
          return c;
        }
      }
    }
  }
  return -1;
}

function normalizeDominio_(val) {
  return cleanStr_(val).toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function looksLikePatente_(val) {
  var norm = normalizeDominio_(val);
  return /^[A-Z]{3}\d{3}$/.test(norm) || /^[A-Z]{2}\d{3}[A-Z]{2}$/.test(norm);
}

function normalizeBaseName_(val) {
  var s = normalizeAscii_(val);
  if (!s) return '';
  if (s.indexOf('plata') !== -1 || s === 'lp') return 'La Plata';
  if (s.indexOf('moreno') !== -1 || s === 'mor') return 'Moreno';
  return cleanStr_(val);
}

function inferBaseFromText_(text) {
  var s = normalizeAscii_(text);
  if (s.indexOf('la plata') !== -1) return 'La Plata';
  if (s.indexOf('moreno') !== -1) return 'Moreno';
  return '';
}

function parseNumber_(val) {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number' && !isNaN(val)) return val;
  var s = String(val).replace(/\s/g, '').replace(/km/ig, '').replace(/^\+/, '');
  if (/^-?\d{1,3}(,\d{3})+$/.test(s)) {
    s = s.replace(/,/g, '');
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  } else {
    s = s.replace(/\./g, '').replace(',', '.');
  }
  var num = parseFloat(s);
  return isNaN(num) ? null : num;
}

function cleanStr_(val) {
  if (val === null || val === undefined) return '';
  return String(val).replace(/\s+/g, ' ').trim();
}

function normalizeAscii_(val) {
  return cleanStr_(val)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}
