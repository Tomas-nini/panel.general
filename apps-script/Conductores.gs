/**
 * ============================================================================
 * MÓDULO: CONDUCTORES Y ACOMPAÑANTES (Conductores.gs)
 * - Lee y edita la pestaña "Conductores y Acompañantes" del Sheet Maestro.
 * - Fila 1 = banners, fila 2 = encabezados, datos desde la fila 3.
 * - Columnas detectadas por encabezado (con índice fijo de respaldo).
 * - "Docs. Vencidos" y "Estado Documentación" son FÓRMULAS del Sheet: nunca se escriben.
 * - Cada cambio queda registrado en la pestaña "Historial Conductores".
 *
 * Ruteo (en Code.gs):
 *   GET  ?module=conductores&action=list          → conductoresHandleGet_(e)
 *   POST {module:'conductores', action:'update'}  → conductoresHandlePost_(ss, body)  (dentro del lock del panel)
 *   POST {module:'conductores', action:'add'}
 * ============================================================================
 */

var CONDUCTORES_SHEET_NAME = 'Conductores y Acompañantes';
var CONDUCTORES_HISTORY_SHEET = 'Historial Conductores';
var CONDUCTORES_HISTORY_HEADERS = ['Fecha registro', 'Fila', 'Persona', 'Acción', 'Campo', 'Valor anterior', 'Valor nuevo'];
var CONDUCTORES_HEADER_ROW = 2;
var CONDUCTORES_FIRST_DATA_ROW = 3;

// key, palabras clave del encabezado, índice 0-based de respaldo, tipo, editable
var CONDUCTORES_COLUMNS = [
  { key: 'ubicacion',           keys: ['ubicacion'],                       idx: 0,  type: 'text',   editable: true,  label: 'Ubicación' },
  { key: 'rol',                 keys: [],                                  idx: 1,  type: 'text',   editable: true,  label: 'Rol' },
  { key: 'apellido',            keys: ['apellido'],                        idx: 2,  type: 'text',   editable: true,  label: 'Apellido' },
  { key: 'nombre',              keys: ['nombre'],                          idx: 3,  type: 'text',   editable: true,  label: 'Nombre' },
  { key: 'dni',                 keys: ['dni'],                             idx: 4,  type: 'number', editable: true,  label: 'DNI' },
  { key: 'cuil',                keys: ['cuil'],                            idx: 5,  type: 'textId', editable: true,  label: 'CUIL' },
  { key: 'legajo',              keys: ['legajo'],                          idx: 6,  type: 'number', editable: true,  label: 'Legajo' },
  { key: 'fechaNacimiento',     keys: ['nacimiento'],                      idx: 7,  type: 'date',   editable: true,  label: 'Fecha de nacimiento' },
  { key: 'telefono',            keys: ['telefono', 'contacto'],            idx: 8,  type: 'textId', editable: true,  label: 'Teléfono' },
  { key: 'domicilio',           keys: ['domicilio'],                       idx: 9,  type: 'text',   editable: true,  label: 'Domicilio' },
  { key: 'fechaIngreso',        keys: ['ingreso'],                         idx: 10, type: 'date',   editable: true,  label: 'Fecha de ingreso' },
  { key: 'vencRegistro',        keys: ['venc. registro', 'venc registro'],       idx: 11, type: 'date',   editable: true,  label: 'Venc. Registro' },
  { key: 'vencCma',             keys: ['c.m.a', 'cma', 'sanitaria'],       idx: 12, type: 'date',   editable: true,  label: 'Venc. CMA / Lib. Sanitaria' },
  { key: 'condicion',           keys: ['condicion'],                       idx: 13, type: 'text',   editable: true,  label: 'Condición / CMA' },
  { key: 'docsVencidos',        keys: ['docs. vencidos', 'docs vencidos'], idx: 14, type: 'formula', editable: false, label: 'Docs. Vencidos' },
  { key: 'estadoDoc',           keys: ['estado documentacion'],            idx: 15, type: 'formula', editable: false, label: 'Estado Documentación' },
  { key: 'alertas',             keys: ['alertas'],                         idx: 16, type: 'text',   editable: true,  label: 'Alertas / Control de Datos' },
  { key: 'registroActualizado', keys: ['registro actualizado'],            idx: 17, type: 'text',   editable: true,  label: 'Registro actualizado' }
];

function conductoresHandleGet_(e) {
  var out;
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SPREADSHEET_ID);
    out = conductoresList_(ss);
    out.ok = true;
  } catch (err) {
    out = { ok: false, error: err && err.message ? err.message : String(err) };
  }
  out.generatedAt = new Date().toISOString();
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function conductoresHandlePost_(ss, body) {
  if (body.action === 'update') return conductoresUpdate_(ss, body);
  if (body.action === 'add') return conductoresAdd_(ss, body);
  throw new Error('Acción de conductores no soportada.');
}

/* ------------------------------------------------------------------------ */

function conductoresGetSheet_(ss) {
  var sh = findSheetFlexible_(ss, [CONDUCTORES_SHEET_NAME, 'Conductores y Acompanantes', 'Conductores']);
  if (!sh) throw new Error('No se encontró la pestaña "' + CONDUCTORES_SHEET_NAME + '".');
  return sh;
}

/** Devuelve {key: índice 0-based} según los encabezados de la fila 2 (respaldo: índice fijo). */
function conductoresColumnMap_(sh) {
  var lastCol = Math.max(sh.getLastColumn(), 18);
  var headers = sh.getRange(CONDUCTORES_HEADER_ROW, 1, 1, lastCol).getDisplayValues()[0].map(function (h) {
    return normalizeAscii_(h).replace(/\s+/g, ' ').trim();
  });
  var map = {};
  CONDUCTORES_COLUMNS.forEach(function (c) {
    var found = -1;
    // 1) el índice fijo, si su encabezado coincide
    if (c.keys.length === 0) {
      found = c.idx;
    } else {
      var hAtIdx = headers[c.idx] || '';
      for (var k = 0; k < c.keys.length; k++) {
        if (hAtIdx.indexOf(c.keys[k]) !== -1) { found = c.idx; break; }
      }
      // 2) si no, buscar por palabra clave en toda la fila
      if (found === -1) {
        for (var i = 0; i < headers.length && found === -1; i++) {
          for (var j = 0; j < c.keys.length; j++) {
            if (headers[i] && headers[i].indexOf(c.keys[j]) !== -1) { found = i; break; }
          }
        }
      }
    }
    map[c.key] = found;
  });
  if (map.apellido === -1 || map.nombre === -1 || map.dni === -1) {
    throw new Error('La pestaña de conductores cambió de estructura (no se encuentran Apellido / Nombre / DNI en la fila 2).');
  }
  return map;
}

function conductoresList_(ss) {
  var sh = conductoresGetSheet_(ss);
  var tz = ss.getSpreadsheetTimeZone() || 'America/Argentina/Buenos_Aires';
  var colMap = conductoresColumnMap_(sh);
  var lastRow = sh.getLastRow();
  var people = [];
  if (lastRow >= CONDUCTORES_FIRST_DATA_ROW) {
    var nRows = lastRow - CONDUCTORES_FIRST_DATA_ROW + 1;
    var nCols = Math.max(sh.getLastColumn(), 18);
    var range = sh.getRange(CONDUCTORES_FIRST_DATA_ROW, 1, nRows, nCols);
    var values = range.getValues();
    var displays = range.getDisplayValues();
    for (var r = 0; r < values.length; r++) {
      var p = conductoresRowToObject_(values[r], displays[r], colMap, tz);
      if (!p.apellido && !p.nombre && !p.dni) continue;
      p.row = CONDUCTORES_FIRST_DATA_ROW + r;
      people.push(p);
    }
  }
  return {
    module: 'conductores',
    sheet: sh.getName(),
    timezone: tz,
    columns: CONDUCTORES_COLUMNS.map(function (c) {
      return { key: c.key, label: c.label, type: c.type, editable: c.editable, col: colMap[c.key] };
    }),
    total: people.length,
    conductores: people
  };
}

function conductoresRowToObject_(valRow, dispRow, colMap, tz) {
  var o = {};
  CONDUCTORES_COLUMNS.forEach(function (c) {
    var i = colMap[c.key];
    if (i === -1 || i === undefined) { o[c.key] = ''; return; }
    var v = valRow[i];
    var d = dispRow[i];
    if (c.type === 'date') {
      o[c.key] = (v instanceof Date) ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : cleanStr_(d);
    } else if (c.key === 'dni') {
      o[c.key] = String(d || '').replace(/\D/g, '');
    } else {
      o[c.key] = cleanStr_(d);
    }
  });
  return o;
}

/* ------------------------------------------------------------------------
   ESCRITURA
   ------------------------------------------------------------------------ */

function conductoresUpdate_(ss, body) {
  var sh = conductoresGetSheet_(ss);
  var tz = ss.getSpreadsheetTimeZone() || 'America/Argentina/Buenos_Aires';
  var colMap = conductoresColumnMap_(sh);
  var fields = body.fields || {};
  var row = conductoresLocateRow_(sh, colMap, body);

  var nCols = Math.max(sh.getLastColumn(), 18);
  var before = sh.getRange(row, 1, 1, nCols).getDisplayValues()[0];
  var persona = conductoresPersonLabel_(before, colMap);
  var changes = conductoresWriteFields_(sh, row, colMap, fields);
  SpreadsheetApp.flush();

  conductoresLog_(ss, row, persona, 'Edición', changes);
  return { conductor: conductoresReadRow_(sh, row, colMap, tz), changed: changes.length };
}

function conductoresAdd_(ss, body) {
  var sh = conductoresGetSheet_(ss);
  var tz = ss.getSpreadsheetTimeZone() || 'America/Argentina/Buenos_Aires';
  var colMap = conductoresColumnMap_(sh);
  var fields = body.fields || {};
  var apellido = cleanStr_(fields.apellido);
  var nombre = cleanStr_(fields.nombre);
  if (!apellido || !nombre) throw new Error('Apellido y nombre son obligatorios.');

  var lastRow = sh.getLastRow();
  if (lastRow < CONDUCTORES_FIRST_DATA_ROW) throw new Error('La pestaña no tiene filas de referencia para copiar fórmulas.');
  var nRows = lastRow - CONDUCTORES_FIRST_DATA_ROW + 1;
  var nCols = Math.max(sh.getLastColumn(), 18);
  var disp = sh.getRange(CONDUCTORES_FIRST_DATA_ROW, 1, nRows, nCols).getDisplayValues();

  // Evitar duplicados por DNI
  var dniNew = String(fields.dni || '').replace(/\D/g, '');
  if (dniNew) {
    for (var i = 0; i < disp.length; i++) {
      if (String(disp[i][colMap.dni] || '').replace(/\D/g, '') === dniNew) {
        throw new Error('Ya existe una persona con DNI ' + dniNew + ' (fila ' + (CONDUCTORES_FIRST_DATA_ROW + i) + ').');
      }
    }
  }

  // Posición: orden alfabético por apellido dentro de la misma ubicación
  var ubic = normalizeAscii_(fields.ubicacion);
  var keyNew = normalizeAscii_(apellido + ' ' + nombre);
  var anchorIdx = -1;     // última fila de la misma ubicación con apellido <= nuevo
  var lastSameUbic = -1;
  for (var r = 0; r < disp.length; r++) {
    var rowUbic = normalizeAscii_(disp[r][colMap.ubicacion]);
    if (!disp[r][colMap.apellido] && !disp[r][colMap.nombre]) continue;
    if (rowUbic !== ubic) continue;
    lastSameUbic = r;
    var k = normalizeAscii_(disp[r][colMap.apellido] + ' ' + disp[r][colMap.nombre]);
    if (k <= keyNew) anchorIdx = r;
  }
  if (anchorIdx === -1) anchorIdx = lastSameUbic === -1 ? disp.length - 1 : -2;

  var newRow;
  if (anchorIdx === -2) {
    // Va primero dentro de su ubicación: se inserta antes de la primera fila de esa ubicación
    var firstSame = -1;
    for (var q = 0; q < disp.length; q++) {
      if (normalizeAscii_(disp[q][colMap.ubicacion]) === ubic) { firstSame = q; break; }
    }
    // Se inserta DESPUÉS de esa fila, se baja su contenido y el alta ocupa su lugar
    // (así la fila nueva queda dentro de los rangos de filtro y formato condicional).
    newRow = CONDUCTORES_FIRST_DATA_ROW + firstSame;
    sh.insertRowBefore(newRow + 1);
    sh.getRange(newRow, 1, 1, nCols).copyTo(sh.getRange(newRow + 1, 1, 1, nCols), SpreadsheetApp.CopyPasteType.PASTE_NORMAL, false);
  } else {
    // Va después de la fila "anchor": se inserta ANTES del anchor y se mueve el anchor una fila arriba
    // (así la fila nueva queda siempre DENTRO de los rangos de filtro y formato condicional).
    var anchorRow = CONDUCTORES_FIRST_DATA_ROW + anchorIdx;
    sh.insertRowBefore(anchorRow);
    sh.getRange(anchorRow + 1, 1, 1, nCols).copyTo(sh.getRange(anchorRow, 1, 1, nCols), SpreadsheetApp.CopyPasteType.PASTE_NORMAL, false);
    newRow = anchorRow + 1;
  }

  // Limpiar campos editables de la fila nueva y escribir los datos
  CONDUCTORES_COLUMNS.forEach(function (c) {
    var ci = colMap[c.key];
    if (c.editable && ci !== -1) sh.getRange(newRow, ci + 1).clearContent();
  });
  var changes = conductoresWriteFields_(sh, newRow, colMap, fields);
  SpreadsheetApp.flush();

  conductoresLog_(ss, newRow, apellido + ', ' + nombre, 'Alta', changes);
  return { conductor: conductoresReadRow_(sh, newRow, colMap, tz), created: true };
}

/** Encuentra la fila a editar: confirma que la fila enviada sigue siendo la misma persona. */
function conductoresLocateRow_(sh, colMap, body) {
  var row = Number(body.row);
  var match = body.match || {};
  var wantDni = String(match.dni || '').replace(/\D/g, '');
  var wantApe = normalizeAscii_(match.apellido);
  var nCols = Math.max(sh.getLastColumn(), 18);

  function isSame(disp) {
    var dni = String(disp[colMap.dni] || '').replace(/\D/g, '');
    if (wantDni) return dni === wantDni;
    return normalizeAscii_(disp[colMap.apellido]) === wantApe &&
      normalizeAscii_(disp[colMap.nombre]) === normalizeAscii_(match.nombre);
  }

  if (row >= CONDUCTORES_FIRST_DATA_ROW && row <= sh.getLastRow()) {
    var disp = sh.getRange(row, 1, 1, nCols).getDisplayValues()[0];
    if (isSame(disp)) return row;
  }
  // La planilla pudo reordenarse: buscar de nuevo
  var lastRow = sh.getLastRow();
  if (lastRow >= CONDUCTORES_FIRST_DATA_ROW) {
    var all = sh.getRange(CONDUCTORES_FIRST_DATA_ROW, 1, lastRow - CONDUCTORES_FIRST_DATA_ROW + 1, nCols).getDisplayValues();
    for (var i = 0; i < all.length; i++) {
      if (isSame(all[i])) return CONDUCTORES_FIRST_DATA_ROW + i;
    }
  }
  throw new Error('No se encontró a la persona en la planilla (¿se borró o cambió el DNI?). Actualizá la lista y probá de nuevo.');
}

/** Escribe solo los campos editables que cambian. Devuelve [{campo, anterior, nuevo}]. */
function conductoresWriteFields_(sh, row, colMap, fields) {
  var changes = [];
  CONDUCTORES_COLUMNS.forEach(function (c) {
    if (!c.editable || !Object.prototype.hasOwnProperty.call(fields, c.key)) return;
    var ci = colMap[c.key];
    if (ci === -1 || ci === undefined) return;
    var cell = sh.getRange(row, ci + 1);
    if (cell.getFormula()) return; // nunca pisar fórmulas
    var prev = cell.getDisplayValue();
    var raw = fields[c.key] === null || fields[c.key] === undefined ? '' : String(fields[c.key]).trim().substring(0, 300);

    if (raw === '') {
      if (prev !== '') { cell.clearContent(); changes.push({ campo: c.label, anterior: prev, nuevo: '' }); }
      return;
    }

    if (c.type === 'date') {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
      if (!m) throw new Error(c.label + ': fecha inválida (se espera AAAA-MM-DD).');
      var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
      if (y < 1900 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) throw new Error(c.label + ': fecha fuera de rango.');
      // Igual que en RTO: texto dd/MM/yyyy → la planilla (locale es_AR) lo convierte en fecha real sin corrimiento de zona.
      cell.setValue(('0' + d).slice(-2) + '/' + ('0' + mo).slice(-2) + '/' + y);
      SpreadsheetApp.flush();
      if (!(cell.getValue() instanceof Date)) cell.setValue(new Date(y, mo - 1, d, 12, 0, 0));
    } else if (c.type === 'number') {
      var digits = raw.replace(/[.\s]/g, '');
      if (/^\d+$/.test(digits)) cell.setValue(Number(digits));
      else cell.setValue(raw);
    } else if (c.type === 'textId') {
      // Teléfono / CUIL: forzar texto si la planilla lo podría tomar como número o fecha
      cell.setValue(/^[\d\-\/.]+$/.test(raw) ? "'" + raw : raw);
    } else {
      cell.setValue(/^[=+\-@]/.test(raw) ? "'" + raw : raw); // evitar que un texto se interprete como fórmula
    }
    var now = cell.getDisplayValue();
    if (now !== prev) changes.push({ campo: c.label, anterior: prev, nuevo: now });
  });
  return changes;
}

function conductoresReadRow_(sh, row, colMap, tz) {
  var nCols = Math.max(sh.getLastColumn(), 18);
  var range = sh.getRange(row, 1, 1, nCols);
  var p = conductoresRowToObject_(range.getValues()[0], range.getDisplayValues()[0], colMap, tz);
  p.row = row;
  return p;
}

function conductoresPersonLabel_(disp, colMap) {
  return cleanStr_(disp[colMap.apellido]) + ', ' + cleanStr_(disp[colMap.nombre]);
}

function conductoresLog_(ss, row, persona, accion, changes) {
  if (!changes || !changes.length) return;
  var hist = getOrCreateSheet_(ss, CONDUCTORES_HISTORY_SHEET, CONDUCTORES_HISTORY_HEADERS);
  var when = Utilities.formatDate(new Date(), 'America/Argentina/Buenos_Aires', 'dd/MM/yyyy HH:mm');
  var rows = changes.map(function (ch) {
    return [when, row, persona, accion, ch.campo, ch.anterior, ch.nuevo];
  });
  hist.getRange(hist.getLastRow() + 1, 1, rows.length, CONDUCTORES_HISTORY_HEADERS.length).setValues(rows);
}
