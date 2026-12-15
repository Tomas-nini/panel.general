/**
 * ============================================================================
 * PANEL DE FLOTA MERCEDES-BENZ ATEGO — Google Apps Script Web App API (Code.gs)
 * ============================================================================
 *
 * INSTRUCCIONES DE PUBLICACIÓN EN GOOGLE SHEETS:
 * 1. Abrí el Google Sheet maestro que contiene las hojas:
 *    - "Fichas Pólizas"
 *    - "Estado de Flota"
 *    - "Resumen"
 * 2. En el menú superior, andá a: Extensiones -> Apps Script.
 * 3. Borrá cualquier código existente en Code.gs y pegá este archivo completo.
 * 4. Hacé clic en "Implementar" (arriba a la derecha) -> "Nueva implementación".
 * 5. En "Seleccionar tipo" (ícono de engranaje), elegí "Aplicación web".
 * 6. Configurá:
 *    - Descripción: "API JSON Panel de Flota Atego"
 *    - Ejecutar como: "Yo" (tu cuenta propietaria/editora del Sheet)
 *    - Quién tiene acceso: "Cualquier persona" (necesario para que GitHub Pages lea el JSON vía CORS sin bloqueo OAuth)
 * 7. Hacé clic en "Implementar", autorizá los permisos de lectura y copiá la URL terminada en `/exec`.
 * 8. Pegá esa URL en `config.js` (APPS_SCRIPT_URL) o directamente desde el botón "Conexión Sheets" del panel web.
 */

// ID del Google Sheet maestro (usado como respaldo directo si getActiveSpreadsheet() no está disponible)
var SPREADSHEET_ID = '1-7_oVBWSjl-7opbcGPUUhook96CA1rXx7Qpl8Bm3s1g';

var SHEET_NAMES = {
  POLIZAS: 'Fichas Pólizas',
  MECANICA: 'Estado de Flota',
  RESUMEN: 'Resumen',
  BASES_OPCIONAL: 'Bases'
};

/**
 * Endpoint HTTP GET principal.
 * Soporta respuesta JSON directa con redirección CORS estándar de Apps Script
 * y también callback JSONP opcional (?callback=fn).
 */
function doGet(e) {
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

/**
 * Construye el payload completo cruzando "Fichas Pólizas", "Estado de Flota" y "Resumen".
 */
function buildFleetPayload_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet() || (SPREADSHEET_ID ? SpreadsheetApp.openById(SPREADSHEET_ID) : null);
  if (!ss) {
    throw new Error('No se pudo abrir el Google Sheet maestro (verificá SPREADSHEET_ID).');
  }
  var tz = ss.getSpreadsheetTimeZone() || Session.getScriptTimeZone() || 'America/Argentina/Buenos_Aires';

  var shPolizas = findSheetFlexible_(ss, [SHEET_NAMES.POLIZAS, 'Fichas Polizas', 'Fichas Póliza']);
  if (!shPolizas) {
    throw new Error('No se encontró la hoja "' + SHEET_NAMES.POLIZAS + '" en este Google Sheet.');
  }

  var shMecanica = findSheetFlexible_(ss, [SHEET_NAMES.MECANICA, 'Estado Flota', 'Mantenimiento']);
  var shResumen = findSheetFlexible_(ss, [SHEET_NAMES.RESUMEN]);
  var shBases = findSheetFlexible_(ss, [SHEET_NAMES.BASES_OPCIONAL, 'Asignación Bases', 'Asignacion Bases']);

  // 1. Leer parámetros globales desde "Resumen"
  var params = readResumenParams_(shResumen);

  // 2. Leer mapa opcional de Bases (si existe una pestaña dedicada Dominio -> Base)
  var externalBaseMap = readOptionalBasesSheet_(shBases);

  // 3. Leer "Estado de Flota" indexado por Dominio normalizado
  var mecanicaByDominio = readEstadoFlota_(shMecanica, tz);

  // 4. Leer "Fichas Pólizas" (filas 3..fin, detectando separador "Fletes BLANCO" y columna Base dinámica)
  var units = readFichasPolizas_(shPolizas, mecanicaByDominio, externalBaseMap, tz);

  return {
    ok: true,
    generatedAt: new Date().toISOString(),
    spreadsheetName: ss.getName(),
    timezone: tz,
    params: params,
    counts: {
      total: units.length,
      flotaPrincipal: units.filter(function (u) { return !u.esFleteBlanco; }).length,
      fletesBlanco: units.filter(function (u) { return u.esFleteBlanco; }).length
    },
    units: units
  };
}

/**
 * Lee parámetros desde "Resumen":
 * - F33: Ventana de alerta documental en días (ej. 30)
 * - B104: Intervalo de Service Preventivo en km (ej. 15.000)
 * - F104 (o fallback F119): Alerta de Próximo Service en km (ej. 2.000)
 * - H104: Ventana de Control Mensual de Km en días (ej. 30)
 */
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
    if (f33 !== null && f33 > 0 && f33 <= 365) {
      params.docAlertDays = f33;
    }
  } catch (_) {}

  try {
    var b104 = parseNumber_(shResumen.getRange('B104').getValue());
    if (b104 !== null && b104 >= 1000) {
      params.serviceIntervalKm = b104;
    }
  } catch (_) {}

  try {
    var f104 = parseNumber_(shResumen.getRange('F104').getValue());
    if (f104 !== null && f104 > 0) {
      params.serviceAlertKm = f104;
    } else {
      var f119 = parseNumber_(shResumen.getRange('F119').getValue());
      if (f119 !== null && f119 > 0) {
        params.serviceAlertKm = f119;
      }
    }
  } catch (_) {}

  try {
    var h104 = parseNumber_(shResumen.getRange('H104').getValue());
    if (h104 !== null && h104 > 0 && h104 <= 365) {
      params.kmControlAlertDays = h104;
    }
  } catch (_) {}

  return params;
}

/**
 * Lee una hoja auxiliar opcional "Bases" con columnas [Dominio, Base].
 */
function readOptionalBasesSheet_(shBases) {
  var map = {};
  if (!shBases) return map;
  var lastRow = shBases.getLastRow();
  if (lastRow < 2) return map;

  var values = shBases.getRange(2, 1, lastRow - 1, 3).getDisplayValues();
  for (var i = 0; i < values.length; i++) {
    var domKey = normalizeDominio_(values[i][0]);
    var baseVal = normalizeBaseName_(values[i][1]);
    if (domKey && baseVal) {
      map[domKey] = baseVal;
    }
  }
  return map;
}

/**
 * Lee "Fichas Pólizas" respetando exactamente las columnas A..AD
 * y detectando dinámicamente:
 * - Fila separadora "Fletes BLANCO" (ej. fila 132)
 * - Columna adicional "Base" / "Sucursal" / "Sede" si fue agregada en el Sheet.
 */
function readFichasPolizas_(sh, mecanicaMap, externalBaseMap, tz) {
  var lastRow = sh.getLastRow();
  var lastCol = Math.max(sh.getLastColumn(), 30); // Al menos hasta col AD (índice 29)
  if (lastRow < 3) return [];

  var rawValues = sh.getRange(1, 1, lastRow, lastCol).getValues();
  var dispValues = sh.getRange(1, 1, lastRow, lastCol).getDisplayValues();

  // Detectar si existe alguna columna llamada "Base", "Planta", "Sucursal" o "Sede" en filas 1 o 2
  var dynamicBaseColIdx = findColumnIndexByHeader_(dispValues.slice(0, 2), ['base', 'sucursal', 'sede', 'planta', 'deposito', 'depósito']);

  var docColumns = [
    { key: 'rto',          label: 'RTO',            col: 12 }, // M
    { key: 'senasa',       label: 'SENASA',         col: 13 }, // N
    { key: 'rptc',         label: 'R.P.T.C.',       col: 14 }, // O
    { key: 'sust_alim',    label: 'Sust. Alim.',    col: 15 }, // P
    { key: 'desinfeccion', label: 'Desinfección',   col: 16 }, // Q
    { key: 'berisso',      label: 'Berisso',        col: 17 }, // R
    { key: 'canuelas',     label: 'Cañuelas',       col: 18 }, // S
    { key: 'fcio_varela',  label: 'Fcio. Varela',   col: 19 }, // T
    { key: 'guamini',      label: 'Guaminí',        col: 20 }, // U
    { key: 'rojas',        label: 'Rojas',          col: 21 }, // V
    { key: 'san_vicente',  label: 'San Vicente',    col: 22 }, // W
    { key: 'berazategui',  label: 'Berazategui',    col: 23 }, // X
    { key: 'reba',         label: 'R.E.B.A.',       col: 24 }, // Y
    { key: 'matafuegos',   label: 'Matafuegos',     col: 25 }  // Z
  ];

  var units = [];
  var isFleteBlancoSection = false;
  var currentSectionBase = '';

  // Filas de datos comienzan en fila 3 (índice 2 en base 0)
  for (var r = 2; r < rawValues.length; r++) {
    var rowRaw = rawValues[r];
    var rowDisp = dispValues[r];
    var sheetRowNumber = r + 1;

    var colADisp = cleanStr_(rowDisp[0]);
    var joinedFirstCols = cleanStr_([rowDisp[0], rowDisp[1], rowDisp[2]].join(' '));

    // Ignorar filas totalmente vacías
    if (!joinedFirstCols && !cleanStr_(rowDisp[9]) && !cleanStr_(rowDisp[29])) {
      continue;
    }

    // Detectar fila separadora "Fletes BLANCO" (ej. fila 132) o separadores de base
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

    // Si no tiene Dominio en columna A, saltar si es un subtítulo o nota al pie
    if (!colADisp || /^dominio$/i.test(colADisp) || /^total/i.test(colADisp)) {
      continue;
    }

    var dominioKey = normalizeDominio_(colADisp);
    var mec = mecanicaMap[dominioKey] || null;

    // Resolver Base dinámicamente desde múltiples fuentes posibles
    var baseRaw = '';
    if (dynamicBaseColIdx !== -1) {
      baseRaw = cleanStr_(rowDisp[dynamicBaseColIdx]);
    }
    if (!baseRaw && mec && mec.base) {
      baseRaw = mec.base;
    }
    if (!baseRaw && externalBaseMap[dominioKey]) {
      baseRaw = externalBaseMap[dominioKey];
    }
    if (!baseRaw) {
      baseRaw = inferBaseFromText_([rowDisp[6], rowDisp[8], rowDisp[29], currentSectionBase].join(' '));
    }
    var normalizedBase = normalizeBaseName_(baseRaw);

    // Mapear Seguro (Col K = índice 10) + 14 habilitaciones (Cols M..Z = índices 12..25)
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
      vehiculo: cleanStr_(rowDisp[1]) || 'Mercedes-Benz Atego',
      modelo: cleanStr_(rowDisp[2]),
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

/**
 * Lee "Estado de Flota" vinculando por Dominio (Col A) y mapeando:
 * - Km y Service (Cols D..J)
 * - 16 Rubros de mantenimiento (Cols K..Z)
 * - Resumen mecánico y Observaciones con "|" (Cols AA..AC)
 */
function readEstadoFlota_(sh, tz) {
  var map = {};
  if (!sh) return map;

  var lastRow = sh.getLastRow();
  var lastCol = Math.max(sh.getLastColumn(), 29); // Hasta Col AC (índice 28)
  if (lastRow < 2) return map;

  var rawValues = sh.getRange(1, 1, lastRow, lastCol).getValues();
  var dispValues = sh.getRange(1, 1, lastRow, lastCol).getDisplayValues();

  var dynamicBaseColIdx = findColumnIndexByHeader_(dispValues.slice(0, 2), ['base', 'sucursal', 'sede', 'planta']);

  var rubroCols = [
    { key: 'servicio_mantenimiento', label: 'Servicio de Mantenimiento',  col: 10 }, // K
    { key: 'luces_opticas',          label: 'Luces y Ópticas',            col: 11 }, // L
    { key: 'frenos',                 label: 'Frenos',                     col: 12 }, // M
    { key: 'amortiguadores',         label: 'Amortiguadores',             col: 13 }, // N
    { key: 'motor_inyeccion',        label: 'Motor e Inyección',          col: 14 }, // O
    { key: 'aceite',                 label: 'Aceite',                     col: 15 }, // P
    { key: 'intercooler',            label: 'Intercooler',                col: 16 }, // Q
    { key: 'anulacion_urea',         label: 'Anulación de Urea',          col: 17 }, // R
    { key: 'espejos',                label: 'Espejos',                    col: 18 }, // S
    { key: 'levantavidrios_puertas', label: 'Levantavidrios y Puertas',   col: 19 }, // T
    { key: 'retenes_diferencial',    label: 'Retenes y Diferencial',      col: 20 }, // U
    { key: 'tren_delantero',         label: 'Tren Delantero y Dirección', col: 21 }, // V
    { key: 'refrigeracion',          label: 'Refrigeración',              col: 22 }, // W
    { key: 'cableado_suelto',        label: 'Control de Cableado Suelto', col: 23 }, // X
    { key: 'sensor_giro',            label: 'Sensor de Giro',             col: 24 }, // Y
    { key: 'otros_arreglos',         label: 'Otros Arreglos',             col: 25 }  // Z
  ];

  for (var r = 1; r < rawValues.length; r++) {
    var rowRaw = rawValues[r];
    var rowDisp = dispValues[r];

    var domDisp = cleanStr_(rowDisp[0]);
    if (!domDisp || /^dominio$/i.test(domDisp)) continue;

    var domKey = normalizeDominio_(domDisp);
    if (!domKey) continue;

    var rubros = {};
    for (var i = 0; i < rubroCols.length; i++) {
      var rc = rubroCols[i];
      rubros[rc.key] = serializeRubroCell_(rowRaw[rc.col], rowDisp[rc.col], tz);
    }

    var baseDetected = dynamicBaseColIdx !== -1 ? normalizeBaseName_(rowDisp[dynamicBaseColIdx]) : '';

    var kmActualParsed = parseNumber_(rowRaw[3] !== '' ? rowRaw[3] : rowDisp[3]);
    var fechaUltCtrl = serializeDateOrStatusCell_(rowRaw[4], rowDisp[4], tz);
    var estadoSrvDisp = cleanStr_(rowDisp[9]);

    // Ignorar lecturas vacías que Excel exporta como 0 km con fecha 1899-12-30 (ej. fila sin lectura vigente)
    if ((kmActualParsed === 0 && /sin\s*datos/i.test(estadoSrvDisp)) || /^1899-|^1900-/.test(fechaUltCtrl)) {
      if (kmActualParsed === 0) kmActualParsed = null;
      if (/^1899-|^1900-/.test(fechaUltCtrl)) fechaUltCtrl = '';
    }

    // Limpiar marcadores "*" residuales si alguna fórmula devolvió vacío
    var vehFromMec = cleanStr_(rowDisp[1]);
    var modFromMec = cleanStr_(rowDisp[2]);

    map[domKey] = {
      hasData: true,
      base: baseDetected,
      vehiculoFallback: vehFromMec,
      modeloFallback: modFromMec,
      kmActual: kmActualParsed,
      fechaUltControl: fechaUltCtrl,
      kmRecorridosUltControl: parseNumber_(rowRaw[5] !== '' ? rowRaw[5] : rowDisp[5]),
      kmUltService: parseNumber_(rowRaw[6] !== '' ? rowRaw[6] : rowDisp[6]),
      proxServiceKm: parseNumber_(rowRaw[7] !== '' ? rowRaw[7] : rowDisp[7]),
      kmRestantesService: parseNumber_(rowRaw[8] !== '' ? rowRaw[8] : rowDisp[8]),
      estadoServiceSheet: estadoSrvDisp,
      rubros: rubros,
      cantArreglos: parseNumber_(rowRaw[26] !== '' ? rowRaw[26] : rowDisp[26]),
      estadoMantenimiento: cleanStr_(rowDisp[27]),
      observacionesMec: cleanStr_(rowDisp[28])
    };
  }

  return map;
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
    rubros: {},
    cantArreglos: 0,
    estadoMantenimiento: '',
    observacionesMec: ''
  };
}

/**
 * Serializa celdas de fechas de vencimiento a ISO "YYYY-MM-DD" o conserva textos clave ("EN TRAMITE", etc.).
 */
function serializeDateOrStatusCell_(rawVal, dispVal, tz) {
  if (rawVal instanceof Date && !isNaN(rawVal.getTime())) {
    return Utilities.formatDate(rawVal, tz, 'yyyy-MM-dd');
  }
  return cleanStr_(dispVal);
}

/**
 * Serializa el valor de un rubro mecánico (fechas en dd/MM/yyyy, booleanos de checkbox o texto descriptivo).
 */
function serializeRubroCell_(rawVal, dispVal, tz) {
  if (typeof rawVal === 'boolean') {
    return rawVal ? 'SI' : '';
  }
  if (rawVal instanceof Date && !isNaN(rawVal.getTime())) {
    return Utilities.formatDate(rawVal, tz || 'America/Argentina/Buenos_Aires', 'dd/MM/yyyy');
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
      if (sName === normalizeAscii_(candidateNames[j])) {
        return sheets[i];
      }
    }
  }
  return null;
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
  // Formatos argentinos comunes: ABC123 (6 chars) o AB123CD (7 chars)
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
  // Si tiene coma y punto, o formato miles con coma (ej. "507,195") vs punto ("507.195")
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
