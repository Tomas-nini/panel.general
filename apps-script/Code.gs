/**
 * ============================================================================
 * PANEL DE FLOTA MERCEDES-BENZ ATEGO — Google Apps Script Web App API (Code.gs)
 * ============================================================================
 *
 * INSTRUCCIONES PARA APLICAR LOS 44 ÍTEMS (OK / FALLA) Y ACTUALIZAR LA API:
 * 1. En tu Google Sheet maestro (1-7_oVBWSjl-7opbcGPUUhook96CA1rXx7Qpl8Bm3s1g),
 *    abrí: Extensiones -> Apps Script.
 * 2. Reemplazá todo el contenido de `Code.gs` por este código y guardá (Ctrl+S).
 * 3. Arriba en la barra del editor de Apps Script, elegí en el desplegable de funciones:
 *    `aplicarChecklist44ItemsEnSheet` y presioná "Ejecutar" (1 sola vez).
 *    -> Eso transformará automáticamente la pestaña "Estado de Flota" dejando intacto
 *       Kilometraje/Service (Cols A..J) y configurando las 44 columnas (Cols K..BB) con
 *       desplegables "OK" / "FALLA", colores rojo/verde y fórmulas de conteo de fallas.
 * 4. Luego hacé clic en "Implementar" -> "Gestionar implementaciones" -> ícono lápiz (Editar)
 *    -> Versión: "Nueva versión" -> "Implementar" (así se mantiene la misma URL `/exec`).
 */

// ID del Google Sheet maestro
var SPREADSHEET_ID = '1-7_oVBWSjl-7opbcGPUUhook96CA1rXx7Qpl8Bm3s1g';

// Opcional: si más adelante querés leer también en directo la planilla donde caen las respuestas
// diarias del Google Form de conductores, pegá aquí su Spreadsheet ID (dejar "" si ya se vuelca en Estado de Flota).
var FORM_CHECKLIST_SPREADSHEET_ID = '';

var SHEET_NAMES = {
  POLIZAS: 'Fichas Pólizas',
  MECANICA: 'Estado de Flota',
  RESUMEN: 'Resumen',
  BASES_OPCIONAL: 'Bases'
};

// Catálogo exacto de los 44 ítems del Checklist Diario de Conductores (Cols K..BB = índices 10..53)
var CHECKLIST_44_SCHEMA = [
  { key: 'sistema_frenos',          label: 'Sistema de Frenos',                col: 10 }, // K
  { key: 'fugas_aire_liquidos',     label: 'Fugas de Aire o Líquidos',         col: 11 }, // L
  { key: 'vigia',                   label: 'Vigía',                            col: 12 }, // M
  { key: 'espejos_retrovisores',    label: 'Espejos Retrovisores',             col: 13 }, // N
  { key: 'cabina',                  label: 'Cabina',                           col: 14 }, // O
  { key: 'estado_furgon',           label: 'Estado Furgón',                    col: 15 }, // P
  { key: 'patentes',                label: 'Patentes',                         col: 16 }, // Q
  { key: 'neumaticos',              label: 'Neumáticos delanteros y traseros', col: 17 }, // R
  { key: 'crique_llave',            label: 'Crique y llave',                   col: 18 }, // S
  { key: 'conos_reflectivos',       label: 'Conos reflectivos',                col: 19 }, // T
  { key: 'rueda_auxilio',           label: 'Rueda de auxilio',                 col: 20 }, // U
  { key: 'parabrisas',              label: 'Parabrisas',                       col: 21 }, // V
  { key: 'cerraduras_cabina',       label: 'Cerraduras cabina',                col: 22 }, // W
  { key: 'cerraduras_furgon',       label: 'Cerraduras furgón',                col: 23 }, // X
  { key: 'limpiaparabrisas',        label: 'Limpiaparabrisas',                 col: 24 }, // Y
  { key: 'insignia_empresa',        label: 'Insignia empresa y otras',         col: 25 }, // Z
  { key: 'paragolpes',              label: 'Paragolpes',                       col: 26 }, // AA
  { key: 'luces_posicion',          label: 'Luces de posición',                col: 27 }, // AB
  { key: 'luces_bajas',             label: 'Luces bajas',                      col: 28 }, // AC
  { key: 'luces_altas',             label: 'Luces altas',                      col: 29 }, // AD
  { key: 'senalizadores',           label: 'Señalizadores IZQ y DER',          col: 30 }, // AE
  { key: 'luces_retroceso',         label: 'Luces de retroceso',               col: 31 }, // AF
  { key: 'luces_freno',             label: 'Luces de freno',                   col: 32 }, // AG
  { key: 'luces_alto_ancho',        label: 'Luces de alto y ancho',            col: 33 }, // AH
  { key: 'cintas_reflectantes',     label: 'Cintas reflectantes',              col: 34 }, // AI
  { key: 'balizas',                 label: 'Balizas',                          col: 35 }, // AJ
  { key: 'luz_cabina',              label: 'Luz de cabina',                    col: 36 }, // AK
  { key: 'luces_tablero',           label: 'Luces de tablero',                 col: 37 }, // AL
  { key: 'butacas',                 label: 'Butacas',                          col: 38 }, // AM
  { key: 'desempanador',            label: 'Desempañador parabrisas',          col: 39 }, // AN
  { key: 'cinturones_seguridad',    label: 'Cinturones de seguridad',          col: 40 }, // AO
  { key: 'matafuegos_chk',          label: 'Matafuegos',                       col: 41 }, // AP
  { key: 'botiquin',                label: 'Botiquín',                         col: 42 }, // AQ
  { key: 'bocina',                  label: 'Bocina',                           col: 43 }, // AR
  { key: 'fajas_sujecion',          label: 'Fajas de sujeción de carros',      col: 44 }, // AS
  { key: 'separador',               label: 'Separador',                        col: 45 }, // AT
  { key: 'pala_hidraulica',         label: 'Pala hidráulica',                  col: 46 }, // AU
  { key: 'llave_comandos_pala',     label: 'Llave de comandos de pala',        col: 47 }, // AV
  { key: 'control_comando_pala',    label: 'Control de comando de pala',       col: 48 }, // AW
  { key: 'liquido_refrigerante',    label: 'Líquido refrigerante',             col: 49 }, // AX
  { key: 'liquido_hidraulico',      label: 'Líquido hidráulico',               col: 50 }, // AY
  { key: 'liquido_frenos',          label: 'Líquido de frenos',                col: 51 }, // AZ
  { key: 'aceite_motor',            label: 'Aceite de motor',                  col: 52 }, // BA
  { key: 'cabina_y_furgon',         label: 'Cabina y furgón',                  col: 53 }  // BB
];

/**
 * Agrega un menú rápido dentro del Google Sheet para ejecutar la configuración con 1 clic.
 */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('Flota Atego')
      .addItem('Configurar 44 Ítems Checklist (OK / FALLA)', 'aplicarChecklist44ItemsEnSheet')
      .addToUi();
  } catch (_) {}
}

/**
 * Endpoint HTTP GET principal (JSON / JSONP).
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

  var params = readResumenParams_(shResumen);
  var externalBaseMap = readOptionalBasesSheet_(shBases);
  var mecanicaByDominio = readEstadoFlota_(shMecanica, tz);
  var units = readFichasPolizas_(shPolizas, mecanicaByDominio, externalBaseMap, tz);

  return {
    ok: true,
    schemaVersion: 'checklist-44-ok-falla-v1',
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
 * ============================================================================
 * MIGRACIÓN AUTOMÁTICA EN GOOGLE SHEETS: 44 ÍTEMS (OK / FALLA) EN ESTADO DE FLOTA
 * ============================================================================
 * Mantiene intactas las columnas A..J (Dominio, Vehículo, Modelo, Km y Service 15.000 km)
 * y reemplaza el bloque de mantenimiento (Cols K en adelante) por los 44 ítems exactos
 * con validación de datos ("OK", "FALLA"), formato condicional rojo/verde y fórmulas.
 */
function aplicarChecklist44ItemsEnSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SPREADSHEET_ID);
  var sh = findSheetFlexible_(ss, [SHEET_NAMES.MECANICA, 'Estado Flota']);
  if (!sh) {
    throw new Error('No se encontró la hoja "Estado de Flota".');
  }

  // Verificar encabezados actuales en fila 2 para saber cuántas columnas tiene el bloque mecánico
  var currentMaxCols = sh.getMaxColumns();
  var row2Headers = sh.getRange(2, 1, 1, currentMaxCols).getDisplayValues()[0];

  // Ubicar dónde empieza hoy la columna de resumen ("Cant. Arreglos" o "Cant. Fallas")
  var summaryStartIdx = -1; // base 0
  for (var c = 10; c < row2Headers.length; c++) {
    var hNorm = normalizeAscii_(row2Headers[c]);
    if (hNorm.indexOf('cant.') === 0 || hNorm.indexOf('cant ') === 0 || hNorm === 'cantidad fallas') {
      summaryStartIdx = c;
      break;
    }
  }

  // En la planilla original: K..Z eran 16 rubros (índices 10..25) y AA (índice 26) era "Cant. Arreglos".
  // Necesitamos 44 columnas de ítems (índices 10..53 => K..BB) y que "Cant. Fallas" quede en BC (índice 54).
  var targetSummaryIdx = 10 + CHECKLIST_44_SCHEMA.length; // 54 (Columna BC, 1-based = 55)

  if (summaryStartIdx !== -1 && summaryStartIdx < targetSummaryIdx) {
    var colsToAdd = targetSummaryIdx - summaryStartIdx; // 54 - 26 = 28 columnas
    // Insertar antes de la última columna del bloque viejo (ej. después de Col Y = col 25)
    // para que Google Sheets desplace automáticamente AA..AD -> BC..BF y actualice Resumen!
    var insertAfterCol1Based = Math.max(11, summaryStartIdx);
    sh.insertColumnsAfter(insertAfterCol1Based, colsToAdd);
  } else if (sh.getMaxColumns() < 58) {
    sh.insertColumnsAfter(sh.getMaxColumns(), 58 - sh.getMaxColumns());
  }

  // Romper merges previos en fila 1 desde Col K hasta Col BF para rearmar los banners limpios
  sh.getRange(1, 11, 1, 48).breakApart();

  // Banner superior K1:BB1 (44 columnas de ítems) y BC1:BE1 (3 columnas de control)
  var bannerChecklist = sh.getRange(1, 11, 1, 44);
  bannerChecklist.merge();
  bannerChecklist
    .setValue('CHECKLIST DIARIO DE CONDUCTORES — ESTADO MECÁNICO (OK / FALLA)')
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

  // Escribir los 44 encabezados exactos en K2:BB2 y los 4 de control en BC2:BF2
  var itemLabelsRow = CHECKLIST_44_SCHEMA.map(function (it) { return it.label; });
  var controlLabelsRow = ['Cant.\nFallas', 'Estado\nMecánico', 'Observaciones', '_Orden_Sup'];
  var fullRow2 = itemLabelsRow.concat(controlLabelsRow);

  var headerRange = sh.getRange(2, 11, 1, fullRow2.length);
  headerRange
    .setValues([fullRow2])
    .setBackground('#334155')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setFontSize(9)
    .setWrap(true)
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle');

  // Ajustar ancho prolijo de las 44 columnas de ítems (K..BB = cols 11..54) y control (BC..BE)
  sh.setColumnWidths(11, 44, 96);
  sh.setColumnWidth(55, 78);  // BC: Cant. Fallas
  sh.setColumnWidth(56, 125); // BD: Estado Mecánico
  sh.setColumnWidth(57, 260); // BE: Observaciones

  var lastDataRow = Math.max(sh.getLastRow(), 139);
  var colADisp = sh.getRange(3, 1, lastDataRow - 2, 2).getDisplayValues();

  // Detectar fila separadora "Fletes BLANCO" (normalmente fila 132) para no pisarla
  var separatorRow = -1;
  for (var i = 0; i < colADisp.length; i++) {
    var rNum = i + 3;
    var joined = cleanStr_(colADisp[i][0] + ' ' + colADisp[i][1]);
    if (/fletes?\s+blanco/i.test(joined) && !looksLikePatente_(colADisp[i][0])) {
      separatorRow = rNum;
      break;
    }
  }

  // Limpiar fechas viejas de reparaciones en K3:BB (solo valores, respetando fila separadora)
  // y aplicar formato texto centrado + desplegable "OK" / "FALLA"
  var dvRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['OK', 'FALLA'], true)
    .setAllowInvalid(false)
    .build();

  var rangesToSetup = [];
  if (separatorRow > 3) {
    rangesToSetup.push(sh.getRange(3, 11, separatorRow - 3, 44));
    if (lastDataRow > separatorRow) {
      rangesToSetup.push(sh.getRange(separatorRow + 1, 11, lastDataRow - separatorRow, 44));
    }
  } else {
    rangesToSetup.push(sh.getRange(3, 11, lastDataRow - 2, 44));
  }

  for (var rngIdx = 0; rngIdx < rangesToSetup.length; rngIdx++) {
    var rg = rangesToSetup[rngIdx];
    // Limpiar únicamente celdas que NO sean ya "OK" o "FALLA" (ej. fechas viejas 07/07/2026)
    var curVals = rg.getDisplayValues();
    var cleanedVals = [];
    for (var rr = 0; rr < curVals.length; rr++) {
      var newRow = [];
      for (var cc = 0; cc < curVals[rr].length; cc++) {
        var cellTxt = cleanStr_(curVals[rr][cc]).toUpperCase();
        newRow.push((cellTxt === 'OK' || cellTxt === 'FALLA') ? cellTxt : '');
      }
      cleanedVals.push(newRow);
    }
    rg.setNumberFormat('@');
    rg.setValues(cleanedVals);
    rg.setDataValidation(dvRule);
    rg.setHorizontalAlignment('center');
    rg.setVerticalAlignment('middle');
    rg.setFontWeight('bold');
  }

  // Escribir fórmulas de control en BC (Cant. Fallas), BD (Estado Mecánico) y BF (_Orden_Sup)
  for (var row = 3; row <= lastDataRow; row++) {
    if (row === separatorRow) continue;
    var domCell = cleanStr_(colADisp[row - 3][0]);
    if (!domCell) continue;

    sh.getRange(row, 55).setFormula('=COUNTIF(K' + row + ':BB' + row + ',"FALLA")').setNumberFormat('#,##0').setHorizontalAlignment('center');
    sh.getRange(row, 56).setFormula(
      '=IF(ISNUMBER(SEARCH("FUERA DE SERVICIO",BE' + row + ')),"FUERA DE SERVICIO",' +
      'IF(ISNUMBER(SEARCH("TALLER",BE' + row + ')),"EN TALLER",' +
      'IF(BC' + row + '>0,"CON FALLAS",IF(COUNTIF(K' + row + ':BB' + row + ',"OK")>0,"OK","SIN CARGA"))))'
    ).setHorizontalAlignment('center');

    if (separatorRow === -1 || row < separatorRow) {
      sh.getRange(row, 58).setFormula('=IF(OR(J' + row + '="SERVICE VENCIDO",J' + row + '="PRÓX. SERVICE"),ROUND(I' + row + ',0)*1000+ROW(),"")');
    }
  }

  // Agregar reglas de Formato Condicional para "FALLA" (Rojo) y "OK" (Verde) sobre K3:BB{lastDataRow}
  var fullChecklistGridRange = sh.getRange(3, 11, lastDataRow - 2, 44);
  var estadoMecRange = sh.getRange(3, 56, lastDataRow - 2, 1);
  var existingRules = sh.getConditionalFormatRules();
  var keptRules = [];

  // Conservar reglas existentes de las columnas A..J (Service / Km)
  for (var er = 0; er < existingRules.length; er++) {
    var ruleRanges = existingRules[er].getRanges();
    var touchesAtoJ = ruleRanges.some(function (r) { return r.getColumn() <= 10; });
    if (touchesAtoJ) {
      keptRules.push(existingRules[er]);
    }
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
  return 'OK: 44 ítems (OK / FALLA) configurados en Estado de Flota (Cols K..BB).';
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
 * Lee "Fichas Pólizas" respetando exactamente las columnas A..AD.
 */
function readFichasPolizas_(sh, mecanicaMap, externalBaseMap, tz) {
  var lastRow = sh.getLastRow();
  var lastCol = Math.max(sh.getLastColumn(), 30);
  if (lastRow < 3) return [];

  var rawValues = sh.getRange(1, 1, lastRow, lastCol).getValues();
  var dispValues = sh.getRange(1, 1, lastRow, lastCol).getDisplayValues();

  var dynamicBaseColIdx = findColumnIndexByHeader_(dispValues.slice(0, 2), ['base', 'sucursal', 'sede', 'planta', 'deposito', 'depósito']);

  var docColumns = [
    { key: 'rto',          col: 12 }, // M
    { key: 'senasa',       col: 13 }, // N
    { key: 'rptc',         col: 14 }, // O
    { key: 'sust_alim',    col: 15 }, // P
    { key: 'desinfeccion', col: 16 }, // Q
    { key: 'berisso',      col: 17 }, // R
    { key: 'canuelas',     col: 18 }, // S
    { key: 'fcio_varela',  col: 19 }, // T
    { key: 'guamini',      col: 20 }, // U
    { key: 'rojas',        col: 21 }, // V
    { key: 'san_vicente',  col: 22 }, // W
    { key: 'berazategui',  col: 23 }, // X
    { key: 'reba',         col: 24 }, // Y
    { key: 'matafuegos',   col: 25 }  // Z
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

    if (!joinedFirstCols && !cleanStr_(rowDisp[9]) && !cleanStr_(rowDisp[29])) {
      continue;
    }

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

    if (!colADisp || /^dominio$/i.test(colADisp) || /^total/i.test(colADisp)) {
      continue;
    }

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

/**
 * Lee "Estado de Flota" vinculando por Dominio (Col A) y mapeando:
 * - Km y Service cada 15.000 km (Cols D..J)
 * - Los 44 ítems del Checklist Diario ("OK" | "FALLA"), detectados dinámicamente por encabezado (Cols K..BB)
 * - Resumen de fallas y Observaciones (Cols BC..BE)
 */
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

  // Verificar si Col K2 ya corresponde al nuevo esquema ("Sistema de Frenos")
  var isNew44Layout = normalizeAscii_(headerRow[10]) === normalizeAscii_('Sistema de Frenos');

  // Resolver la columna real de cada uno de los 44 ítems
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

  // Ubicar dinámicamente Cant. Fallas, Estado Mecánico y Observaciones
  var cantColIdx = findColFromIndex_(headerRow, 10, ['cant. fallas', 'cant fallas', 'cantidad fallas']);
  var estadoColIdx = findColFromIndex_(headerRow, 10, ['estado mecanico', 'estado mantenimiento']);
  var obsColIdx = findColFromIndex_(headerRow, 10, ['observaciones']);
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
      if (/^FALLA\b/i.test(cellVal)) {
        fallasComputed++;
      }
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
      observacionesMec: obsMecDisp
    };
  }

  // Si se configuró un Google Sheet externo de respuestas diarias del formulario, superponer última lectura por Dominio
  if (FORM_CHECKLIST_SPREADSHEET_ID) {
    overlayExternalFormResponses_(map);
  }

  return map;
}

/**
 * Normaliza el valor de cada celda del checklist a "OK", "FALLA" (o "FALLA: detalle") o "".
 */
function normalizeChecklistValue_(dispVal) {
  var s = cleanStr_(dispVal);
  if (!s) return '';
  if (/^falla\b/i.test(s)) {
    return s.length === 5 ? 'FALLA' : ('FALLA: ' + s.slice(5).replace(/^[\s:\-–]+/, ''));
  }
  if (/^ok\b/i.test(s)) {
    return 'OK';
  }
  return '';
}

/**
 * Opcional: Si FORM_CHECKLIST_SPREADSHEET_ID está configurado, lee la última fila enviada
 * por cada Dominio en el Sheet de respuestas del formulario de conductores.
 */
function overlayExternalFormResponses_(mecanicaMap) {
  try {
    var formSs = SpreadsheetApp.openById(FORM_CHECKLIST_SPREADSHEET_ID);
    var formSh = formSs.getSheets()[0];
    if (!formSh || formSh.getLastRow() < 2) return;

    var vals = formSh.getDataRange().getDisplayValues();
    var headers = vals[0];
    var domCol = findColFromIndex_(headers, 0, ['dominio', 'patente', 'movil', 'móvil', 'unidad', 'camion', 'camión']);
    if (domCol === -1) return;

    var itemCols = CHECKLIST_44_SCHEMA.map(function (spec) {
      var normTarget = normalizeAscii_(spec.label);
      var idx = -1;
      for (var c = 0; c < headers.length; c++) {
        if (normalizeAscii_(headers[c]).indexOf(normTarget) !== -1) {
          idx = c;
          break;
        }
      }
      return { key: spec.key, idx: idx };
    });

    for (var r = 1; r < vals.length; r++) {
      var row = vals[r];
      var domKey = normalizeDominio_(row[domCol]);
      if (!domKey) continue;
      if (!mecanicaMap[domKey]) {
        mecanicaMap[domKey] = createEmptyMecanica_();
      }
      var targetChk = mecanicaMap[domKey].checklist || {};
      var fallas = 0;
      for (var k = 0; k < itemCols.length; k++) {
        var ic = itemCols[k];
        if (ic.idx !== -1) {
          var v = normalizeChecklistValue_(row[ic.idx]);
          if (v) targetChk[ic.key] = v;
        }
        if (/^FALLA\b/i.test(targetChk[ic.key] || '')) fallas++;
      }
      mecanicaMap[domKey].checklist = targetChk;
      mecanicaMap[domKey].rubros = targetChk;
      mecanicaMap[domKey].cantFallas = fallas;
      mecanicaMap[domKey].cantArreglos = fallas;
    }
  } catch (_) {}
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
    observacionesMec: ''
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
      if (sName === normalizeAscii_(candidateNames[j])) {
        return sheets[i];
      }
    }
  }
  return null;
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
