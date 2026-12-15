/**
 * ============================================================================
 * APP PRINCIPAL — PANEL VISUAL DE FLOTA MERCEDES-BENZ ATEGO
 * ============================================================================
 * - Sincronización en tiempo real con Google Sheets (vía Apps Script Web App JSON)
 *   y fallback automático a Modo Demo realista (136 unidades: 129 + 7 Fletes BLANCO).
 * - Evaluación dinámica de fechas en el navegador contra `new Date()`.
 * - Diagnóstico mecánico interactivo sobre SVG vista aérea (grilla) y SVG 3/4 (modal).
 */

(function () {
  'use strict';

  var CONFIG = window.FLEET_CONFIG || {};
  var STORAGE_KEYS = {
    SCRIPT_URL: 'atego_fleet_apps_script_url_v1',
    BASE_OVERRIDES: 'atego_fleet_base_overrides_v1',
    DENSITY: 'atego_fleet_density_v1',
    INCLUDE_BLANCO: 'atego_fleet_include_blanco_v1'
  };

  // Estado central de la aplicación
  var state = {
    rawPayload: null,
    units: [],
    filteredUnits: [],
    params: {
      docAlertDays: CONFIG.DEFAULT_DOC_ALERT_DAYS || 30,
      serviceIntervalKm: CONFIG.SERVICE_INTERVAL_KM || 15000,
      serviceAlertKm: CONFIG.DEFAULT_SERVICE_ALERT_KM || 2000,
      kmControlAlertDays: CONFIG.DEFAULT_KM_CONTROL_ALERT_DAYS || 30
    },
    isDemo: true,
    lastSyncDate: null,
    isLoading: false,
    filters: {
      query: '',
      base: 'ALL',          // 'ALL' | 'La Plata' | 'Moreno' | 'FLETES_BLANCO' | 'SIN_BASE'
      docStatus: 'ALL',     // 'ALL' | 'VENCIDO' | 'PROXIMO' | 'AL_DIA' | 'EN_TRAMITE' | 'GRIS'
      mecStatus: 'ALL',     // 'ALL' | 'ALERTA' | 'ROJO' | 'AMBAR' | 'OPTIMO'
      includeBlanco: loadBoolStorage(STORAGE_KEYS.INCLUDE_BLANCO, true)
    },
    density: localStorage.getItem(STORAGE_KEYS.DENSITY) || 'comfort',
    localBaseOverrides: loadJsonStorage(STORAGE_KEYS.BASE_OVERRIDES, {}),
    selectedDominioKey: null,
    autoRefreshTimer: null
  };

  // Referencias al DOM
  var dom = {};

  document.addEventListener('DOMContentLoaded', init);

  function init() {
    cacheDom();
    if (CONFIG.APP_TITLE) {
      dom.appTitle.textContent = CONFIG.APP_TITLE;
    }
    dom.includeBlancoToggle.checked = state.filters.includeBlanco;
    applyDensityUI(state.density);
    bindEvents();
    loadFleetData(false);
    setupAutoRefresh();
  }

  function cacheDom() {
    dom.appTitle = document.getElementById('appTitle');
    dom.dataSourceBadge = document.getElementById('dataSourceBadge');
    dom.syncStatusText = document.getElementById('syncStatusText');
    dom.alertBanner = document.getElementById('alertBanner');

    dom.searchInput = document.getElementById('searchInput');
    dom.clearSearchBtn = document.getElementById('clearSearchBtn');
    dom.refreshBtn = document.getElementById('refreshBtn');
    dom.openSettingsBtn = document.getElementById('openSettingsBtn');

    dom.kpiCards = Array.prototype.slice.call(document.querySelectorAll('.kpi-card'));
    dom.kpiTotal = document.getElementById('kpiTotal');
    dom.kpiTotalMeta = document.getElementById('kpiTotalMeta');
    dom.kpiDocVencida = document.getElementById('kpiDocVencida');
    dom.kpiDocVencidaMeta = document.getElementById('kpiDocVencidaMeta');
    dom.kpiDocProxima = document.getElementById('kpiDocProxima');
    dom.kpiDocProximaMeta = document.getElementById('kpiDocProximaMeta');
    dom.kpiDocAlDia = document.getElementById('kpiDocAlDia');
    dom.kpiDocAlDiaMeta = document.getElementById('kpiDocAlDiaMeta');
    dom.kpiMecAlertas = document.getElementById('kpiMecAlertas');
    dom.kpiMecAlertasMeta = document.getElementById('kpiMecAlertasMeta');

    dom.baseSegmented = document.getElementById('baseSegmented');
    dom.segBtnSinBase = document.getElementById('segBtnSinBase');
    dom.countBaseAll = document.getElementById('countBaseAll');
    dom.countBaseLP = document.getElementById('countBaseLP');
    dom.countBaseMoreno = document.getElementById('countBaseMoreno');
    dom.countBaseBlanco = document.getElementById('countBaseBlanco');
    dom.countBaseUnassigned = document.getElementById('countBaseUnassigned');

    dom.docFilterSelect = document.getElementById('docFilterSelect');
    dom.mecFilterSelect = document.getElementById('mecFilterSelect');
    dom.includeBlancoToggle = document.getElementById('includeBlancoToggle');
    dom.densityBtns = Array.prototype.slice.call(document.querySelectorAll('.density-btn'));

    dom.legendAlertDays = document.getElementById('legendAlertDays');
    dom.visibleCountLabel = document.getElementById('visibleCountLabel');
    dom.resetFiltersBtn = document.getElementById('resetFiltersBtn');
    dom.fleetSectionsContainer = document.getElementById('fleetSectionsContainer');

    // Modal Camión
    dom.truckModalBackdrop = document.getElementById('truckModalBackdrop');
    dom.modalDominioTitle = document.getElementById('modalDominioTitle');
    dom.modalVehiculoTitle = document.getElementById('modalVehiculoTitle');
    dom.modalModeloBadge = document.getElementById('modalModeloBadge');
    dom.modalGrupoBadge = document.getElementById('modalGrupoBadge');
    dom.modalFueraServicioBadge = document.getElementById('modalFueraServicioBadge');
    dom.modalSubSpecs = document.getElementById('modalSubSpecs');
    dom.modalBaseAssignSelect = document.getElementById('modalBaseAssignSelect');
    dom.prevTruckBtn = document.getElementById('prevTruckBtn');
    dom.nextTruckBtn = document.getElementById('nextTruckBtn');
    dom.closeTruckModalBtn = document.getElementById('closeTruckModalBtn');
    dom.modalTechStrip = document.getElementById('modalTechStrip');

    dom.modalMechStatusBadge = document.getElementById('modalMechStatusBadge');
    dom.modalAtego34Container = document.getElementById('modalAtego34Container');
    dom.modalServiceBox = document.getElementById('modalServiceBox');
    dom.modalFaultCountLabel = document.getElementById('modalFaultCountLabel');
    dom.modalMechIssuesList = document.getElementById('modalMechIssuesList');

    dom.modalDocStatusBadge = document.getElementById('modalDocStatusBadge');
    dom.modalDocCountersStrip = document.getElementById('modalDocCountersStrip');
    dom.modalDocsList = document.getElementById('modalDocsList');
    dom.modalObservationsContent = document.getElementById('modalObservationsContent');

    // Modal Configuración
    dom.settingsModalBackdrop = document.getElementById('settingsModalBackdrop');
    dom.closeSettingsModalBtn = document.getElementById('closeSettingsModalBtn');
    dom.scriptUrlInput = document.getElementById('scriptUrlInput');
    dom.settingsTestFeedback = document.getElementById('settingsTestFeedback');
    dom.useDemoModeBtn = document.getElementById('useDemoModeBtn');
    dom.clearLocalBaseBtn = document.getElementById('clearLocalBaseBtn');
    dom.saveScriptUrlBtn = document.getElementById('saveScriptUrlBtn');
  }

  /* ========================================================================
     CARGA Y SINCRONIZACIÓN DE DATOS (GOOGLE SHEETS / MODO DEMO)
     ======================================================================== */

  function getConfiguredScriptUrl() {
    var stored = localStorage.getItem(STORAGE_KEYS.SCRIPT_URL);
    if (stored !== null && stored.trim() !== '') {
      return stored.trim();
    }
    return (CONFIG.APPS_SCRIPT_URL || '').trim();
  }

  function loadFleetData(isManualRefresh) {
    if (state.isLoading) return;
    var url = getConfiguredScriptUrl();

    if (!url) {
      var demoPayload = window.DemoFleetData.buildDemoPayload();
      ingestPayload(demoPayload, true);
      hideAlertBanner();
      return;
    }

    state.isLoading = true;
    dom.refreshBtn.classList.add('is-spinning');
    dom.syncStatusText.textContent = 'Sincronizando con Google Sheets...';

    var sep = url.indexOf('?') === -1 ? '?' : '&';
    var fetchUrl = url + sep + '_ts=' + Date.now();

    fetch(fetchUrl, { method: 'GET', cache: 'no-store' })
      .then(function (resp) {
        if (!resp.ok) {
          throw new Error('HTTP ' + resp.status);
        }
        return resp.json();
      })
      .then(function (data) {
        if (!data || data.ok === false || !Array.isArray(data.units)) {
          throw new Error((data && data.error) || 'Formato JSON inválido devuelto por Apps Script.');
        }
        ingestPayload(data, false);
        hideAlertBanner();
      })
      .catch(function (err) {
        console.error('Error al sincronizar con Google Sheets:', err);
        if (!state.units.length) {
          var fallback = window.DemoFleetData.buildDemoPayload();
          ingestPayload(fallback, true);
        }
        showAlertBanner(
          'No se pudo conectar con la URL de Google Apps Script (' + err.message + '). ' +
          (state.isDemo ? 'Se muestran datos de demostración.' : 'Se mantienen los últimos datos sincronizados.')
        );
      })
      .finally(function () {
        state.isLoading = false;
        dom.refreshBtn.classList.remove('is-spinning');
        if (isManualRefresh && state.isDemo && !url) {
          // Re-evaluar fechas contra la hora actual
          ingestPayload(window.DemoFleetData.buildDemoPayload(), true);
        }
      });
  }

  function ingestPayload(payload, isDemo) {
    state.rawPayload = payload;
    state.isDemo = Boolean(isDemo || payload.isDemo);
    state.lastSyncDate = new Date();

    if (payload.params) {
      state.params.docAlertDays = Number(payload.params.docAlertDays) || CONFIG.DEFAULT_DOC_ALERT_DAYS || 30;
      state.params.serviceIntervalKm = Number(payload.params.serviceIntervalKm) || CONFIG.SERVICE_INTERVAL_KM || 15000;
      state.params.serviceAlertKm = Number(payload.params.serviceAlertKm) || CONFIG.DEFAULT_SERVICE_ALERT_KM || 2000;
      state.params.kmControlAlertDays = Number(payload.params.kmControlAlertDays) || CONFIG.DEFAULT_KM_CONTROL_ALERT_DAYS || 30;
    }

    dom.legendAlertDays.textContent = String(state.params.docAlertDays);

    var todayMidnight = getBrowserTodayMidnight();
    state.units = (payload.units || []).map(function (rawUnit, idx) {
      return enrichUnit(rawUnit, idx, todayMidnight);
    });

    updateSyncHeader();
    applyFiltersAndRender();

    // Si hay un camión abierto en el modal, refrescar su vista en vivo
    if (state.selectedDominioKey && !dom.truckModalBackdrop.hidden) {
      var updated = findUnitByKey(state.selectedDominioKey);
      if (updated) {
        renderTruckModal(updated);
      }
    }
  }

  function updateSyncHeader() {
    if (state.isDemo) {
      dom.dataSourceBadge.textContent = 'Modo Demo';
      dom.dataSourceBadge.className = 'source-pill is-demo';
    } else {
      dom.dataSourceBadge.textContent = 'Google Sheets · En vivo';
      dom.dataSourceBadge.className = 'source-pill is-live';
    }

    var hh = String(state.lastSyncDate.getHours()).padStart(2, '0');
    var mm = String(state.lastSyncDate.getMinutes()).padStart(2, '0');
    var sheetTitle = (state.rawPayload && state.rawPayload.spreadsheetName) ? state.rawPayload.spreadsheetName : '';
    dom.syncStatusText.textContent =
      state.units.length + ' unidades · Ventana alerta: ' + state.params.docAlertDays + ' días · Sync ' + hh + ':' + mm +
      (sheetTitle && !state.isDemo ? ' (' + sheetTitle + ')' : '');
  }

  function setupAutoRefresh() {
    if (state.autoRefreshTimer) {
      clearInterval(state.autoRefreshTimer);
    }
    var mins = Number(CONFIG.AUTO_REFRESH_MINUTES) || 0;
    if (mins > 0) {
      state.autoRefreshTimer = setInterval(function () {
        if (getConfiguredScriptUrl()) {
          loadFleetData(false);
        }
      }, mins * 60 * 1000);
    }
  }

  /* ========================================================================
     MOTOR DE REGLAS DE NEGOCIO: DOCUMENTACIÓN Y DIAGNÓSTICO MECÁNICO
     ======================================================================== */

  function enrichUnit(raw, index, todayMidnight) {
    var dominio = String(raw.dominio || '').trim().toUpperCase();
    var dominioKey = normalizeDominioKey(raw.dominioKey || dominio || ('UNIT' + index));

    // Resolver Base (localStorage override > config.js override > valor del Sheet)
    var baseOverride = state.localBaseOverrides[dominioKey] !== undefined
      ? state.localBaseOverrides[dominioKey]
      : (CONFIG.BASE_OVERRIDES && CONFIG.BASE_OVERRIDES[dominioKey]);

    var resolvedBase = normalizeBaseLabel(baseOverride !== undefined ? baseOverride : raw.base);

    var docEval = evaluateUnitDocuments(raw, todayMidnight, state.params.docAlertDays);
    var mecEval = evaluateUnitMechanics(raw, state.params, docEval.isOutOfService, todayMidnight);

    var vehiculoResolved = raw.vehiculo || (raw.mecanica && raw.mecanica.vehiculoFallback) || 'Mercedes-Benz Atego';
    var modeloResolved = raw.modelo || (raw.mecanica && raw.mecanica.modeloFallback) || '—';

    var searchBlob = [
      dominio,
      dominioKey,
      vehiculoResolved,
      modeloResolved,
      raw.tipo,
      raw.uso,
      resolvedBase,
      raw.grupo,
      raw.nroMotor,
      raw.chasis,
      raw.telefono,
      raw.seguro && raw.seguro.nroPoliza,
      raw.seguro && raw.seguro.tomador,
      raw.observacionesDoc,
      raw.mecanica && raw.mecanica.observacionesMec,
      mecEval.searchKeywords
    ].join(' ').toLowerCase();

    return {
      index: index,
      rowNumber: raw.rowNumber || (index + 3),
      dominio: dominio,
      dominioKey: dominioKey,
      vehiculo: vehiculoResolved,
      shortVehiculo: shortenVehicleName(vehiculoResolved),
      modelo: modeloResolved,
      nroMotor: raw.nroMotor || '—',
      chasis: raw.chasis || '—',
      tipo: raw.tipo || 'Furgón',
      uso: raw.uso || 'Carga General',
      telefono: raw.telefono || '',
      seguro: raw.seguro || {},
      observacionesDoc: raw.observacionesDoc || '',
      esFleteBlanco: Boolean(raw.esFleteBlanco),
      grupo: raw.esFleteBlanco ? 'Fletes BLANCO' : 'Flota Principal',
      base: resolvedBase,
      rawBaseFromSheet: normalizeBaseLabel(raw.base),
      doc: docEval,
      mec: mecEval,
      rawMecanica: raw.mecanica || {},
      searchBlob: searchBlob
    };
  }

  /**
   * Evalúa dinámicamente la Póliza de Seguro + las 14 habilitaciones contra `todayMidnight`.
   */
  function evaluateUnitDocuments(raw, todayMidnight, alertDays) {
    var schema = CONFIG.DOCUMENTS_SCHEMA || [];
    var rawDocs = raw.documentos || {};
    var sheetEstado = String((raw.controlSheet && raw.controlSheet.estadoDocumentacion) || '').trim();

    var isOutOfService = /fuera\s*de\s*servicio|\bbaja\b/i.test(sheetEstado) ||
                         /fuera\s*de\s*servicio/i.test(String(raw.uso || ''));

    var items = [];
    var habValidDateCount = 0; // Cantidad de habilitaciones operativas (Cols M..Z) con fecha cargada
    var counts = {
      vencidos: 0,
      proximos: 0,
      enTramite: 0,
      alDia: 0,
      sinDato: 0
    };

    for (var i = 0; i < schema.length; i++) {
      var spec = schema[i];
      var cellVal = rawDocs[spec.key];
      if (spec.key === 'seguro' && !cellVal && raw.seguro && raw.seguro.vencimiento) {
        cellVal = raw.seguro.vencimiento;
      }

      var evaluated = evaluateSingleDocumentCell(cellVal, todayMidnight, alertDays);
      if (evaluated.status === 'VENCIDO') counts.vencidos++;
      else if (evaluated.status === 'PROXIMO') counts.proximos++;
      else if (evaluated.status === 'EN_TRAMITE') counts.enTramite++;
      else if (evaluated.status === 'AL_DIA') counts.alDia++;
      else counts.sinDato++;

      if (spec.key !== 'seguro' && (evaluated.status === 'VENCIDO' || evaluated.status === 'PROXIMO' || evaluated.status === 'AL_DIA')) {
        habValidDateCount++;
      }

      items.push({
        key: spec.key,
        label: spec.label,
        shortLabel: spec.shortLabel,
        category: spec.category,
        col: spec.col,
        status: evaluated.status,
        priority: evaluated.priority,
        diffDays: evaluated.diffDays,
        formattedDate: evaluated.formattedDate,
        relativeText: evaluated.relativeText,
        rawText: evaluated.rawText
      });
    }

    // Ordenar estrictamente por prioridad visual para la columna derecha del modal:
    // 1. VENCIDOS -> 2. PRÓXIMOS A VENCER -> 3. EN TRÁMITE -> 4. AL DÍA -> 5. SIN DATO
    items.sort(function (a, b) {
      if (a.priority !== b.priority) return a.priority - b.priority;
      if (a.diffDays !== null && b.diffDays !== null) return a.diffDays - b.diffDays;
      return 0;
    });

    var overallStatus;
    var cardColorClass;
    var badgeLabel;
    var pillClass;
    var microClass;

    if (isOutOfService) {
      overallStatus = 'FUERA_SERVICIO';
      cardColorClass = 'doc-gray';
      badgeLabel = 'Fuera de servicio';
      pillClass = 'pill-status-gray';
      microClass = 'micro-gray';
    } else if (counts.vencidos > 0 || (/^vencid[oa]/i.test(sheetEstado) && counts.alDia === 0 && counts.proximos === 0)) {
      overallStatus = 'VENCIDO';
      cardColorClass = 'doc-red';
      badgeLabel = counts.vencidos > 0
        ? (counts.vencidos === 1 ? '1 doc. vencido' : counts.vencidos + ' docs. vencidos')
        : 'Doc. vencida';
      pillClass = 'pill-status-red';
      microClass = 'micro-red';
    } else if (counts.proximos > 0) {
      overallStatus = 'PROXIMO';
      cardColorClass = 'doc-amber';
      badgeLabel = counts.proximos === 1 ? '1 próx. a vencer' : counts.proximos + ' próx. a vencer';
      pillClass = 'pill-status-amber';
      microClass = 'micro-amber';
    } else if (habValidDateCount > 0) {
      overallStatus = 'AL_DIA';
      cardColorClass = 'doc-green';
      badgeLabel = counts.enTramite > 0 ? 'Al día · ' + counts.enTramite + ' en trám.' : 'Doc. al día';
      pillClass = 'pill-status-green';
      microClass = 'micro-green';
    } else {
      // Igual que la fórmula real de Fichas Pólizas (COUNT(M:Z)=0 => "SIN DATOS VENC."),
      // si solo tiene la póliza colectiva pero ninguna de las 14 habilitaciones con fecha cargada:
      overallStatus = 'SIN_DATOS';
      cardColorClass = 'doc-gray';
      badgeLabel = counts.enTramite > 0 ? 'En trám. · S/venc.' : 'Sin datos venc.';
      pillClass = 'pill-status-gray';
      microClass = 'micro-gray';
    }

    return {
      isOutOfService: isOutOfService,
      overallStatus: overallStatus,
      cardColorClass: cardColorClass,
      badgeLabel: badgeLabel,
      pillClass: pillClass,
      microClass: microClass,
      counts: counts,
      items: items
    };
  }

  function evaluateSingleDocumentCell(rawVal, todayMidnight, alertDays) {
    var str = String(rawVal === null || rawVal === undefined ? '' : rawVal).trim();

    if (!str || /^(-|—|n\/a|no\s*aplica|s\/d|sin\s*dato[s]?)$/i.test(str)) {
      return {
        status: 'SIN_DATO',
        priority: 5,
        diffDays: null,
        formattedDate: '—',
        relativeText: 'Sin dato / No aplica',
        rawText: str
      };
    }

    // "EN TRAMITE" (ej. en SENASA) -> Badge celeste informativo, NO cuenta como vencido
    if (/en\s*tr[aá]mite|tramitando/i.test(str)) {
      return {
        status: 'EN_TRAMITE',
        priority: 3,
        diffDays: null,
        formattedDate: 'En gestión',
        relativeText: 'EN TRÁMITE',
        rawText: str
      };
    }

    if (/^vencid[oa]s?$/i.test(str)) {
      return {
        status: 'VENCIDO',
        priority: 1,
        diffDays: -1,
        formattedDate: 'Vencido',
        relativeText: 'VENCIDO',
        rawText: str
      };
    }

    var parsedDate = parseFlexibleDateLocal(str);
    if (!parsedDate) {
      // Si hay un texto informativo distinto (ej. "EXENTO" o "PERMANENTE")
      if (/exent[oa]|permanente|vigente|al\s*d[ií]a/i.test(str)) {
        return {
          status: 'AL_DIA',
          priority: 4,
          diffDays: 9999,
          formattedDate: str.toUpperCase(),
          relativeText: 'Vigente',
          rawText: str
        };
      }
      return {
        status: 'SIN_DATO',
        priority: 5,
        diffDays: null,
        formattedDate: str,
        relativeText: 'Sin fecha válida',
        rawText: str
      };
    }

    var diffDays = Math.round((parsedDate.getTime() - todayMidnight.getTime()) / 86400000);
    var formatted = formatDateAR(parsedDate);

    if (diffDays < 0) {
      var overdue = Math.abs(diffDays);
      return {
        status: 'VENCIDO',
        priority: 1,
        diffDays: diffDays,
        formattedDate: formatted,
        relativeText: overdue === 1 ? 'Vencido ayer' : 'Vencido hace ' + overdue + ' días',
        rawText: str
      };
    }

    if (diffDays <= alertDays) {
      return {
        status: 'PROXIMO',
        priority: 2,
        diffDays: diffDays,
        formattedDate: formatted,
        relativeText: diffDays === 0 ? 'Vence hoy' : (diffDays === 1 ? 'Vence mañana' : 'Vence en ' + diffDays + ' días'),
        rawText: str
      };
    }

    return {
      status: 'AL_DIA',
      priority: 4,
      diffDays: diffDays,
      formattedDate: formatted,
      relativeText: 'Al día (' + diffDays + ' d)',
      rawText: str
    };
  }

  /**
   * Evalúa el Estado Mecánico completo (Service 15.000 km + 16 rubros K..Z + Observaciones con "|")
   * y construye el mapa de zonas rojas para el boceto 3/4 y el porcentaje progresivo para la grilla.
   */
  function evaluateUnitMechanics(raw, params, isOutOfService, todayMidnight) {
    var m = raw.mecanica || {};
    var intervalKm = params.serviceIntervalKm || 15000;
    var alertKm = params.serviceAlertKm || 2000;
    var kmControlAlertDays = params.kmControlAlertDays || 30;

    var kmActual = isFiniteNumber(m.kmActual) ? Math.round(m.kmActual) : null;
    var kmUltService = isFiniteNumber(m.kmUltService) ? Math.round(m.kmUltService) : null;
    var proxServiceKm = isFiniteNumber(m.proxServiceKm)
      ? Math.round(m.proxServiceKm)
      : (kmUltService !== null ? kmUltService + intervalKm : null);

    var kmRestantes = (proxServiceKm !== null && kmActual !== null)
      ? (proxServiceKm - kmActual)
      : (isFiniteNumber(m.kmRestantesService) ? Math.round(m.kmRestantesService) : null);

    var parsedCtrlDate = parseFlexibleDateLocal(m.fechaUltControl);
    var daysSinceKmCtrl = (parsedCtrlDate && todayMidnight)
      ? Math.round((todayMidnight.getTime() - parsedCtrlDate.getTime()) / 86400000)
      : null;

    var sheetSrv = String(m.estadoServiceSheet || '').trim();
    var serviceStatus = 'SIN_DATOS_KM';
    var serviceLabel = 'Sin datos Km';
    var servicePillClass = 'pill-status-gray';
    var serviceBarClass = 'bar-gray';
    var serviceProgressPct = 0;

    if (kmRestantes !== null) {
      var traveledSinceLast = intervalKm - kmRestantes;
      serviceProgressPct = Math.max(4, Math.min(100, Math.round((traveledSinceLast / intervalKm) * 100)));

      if (kmRestantes < 0 || /vencid[oa]/i.test(sheetSrv)) {
        serviceStatus = 'SERVICE_VENCIDO';
        serviceLabel = 'Service vencido (' + formatKm(Math.abs(kmRestantes)) + ' km exc.)';
        servicePillClass = 'pill-status-red';
        serviceBarClass = 'bar-red';
        serviceProgressPct = 100;
      } else if (kmRestantes <= alertKm || /pr[oó]x/i.test(sheetSrv)) {
        serviceStatus = 'PROX_SERVICE';
        serviceLabel = 'Próx. service en ' + formatKm(kmRestantes) + ' km';
        servicePillClass = 'pill-status-amber';
        serviceBarClass = 'bar-amber';
      } else if (/atrasad[oa]/i.test(sheetSrv) || (daysSinceKmCtrl !== null && daysSinceKmCtrl >= kmControlAlertDays)) {
        serviceStatus = 'CONTROL_KM_ATRASADO';
        serviceLabel = 'Ctrl. Km atrasado (' + formatKm(kmRestantes) + ' km rest.)';
        servicePillClass = 'pill-status-amber';
        serviceBarClass = 'bar-green';
      } else {
        serviceStatus = 'AL_DIA';
        serviceLabel = 'Service al día (' + formatKm(kmRestantes) + ' km rest.)';
        servicePillClass = 'pill-status-green';
        serviceBarClass = 'bar-green';
      }
    } else if (/vencid[oa]/i.test(sheetSrv)) {
      serviceStatus = 'SERVICE_VENCIDO';
      serviceLabel = 'Service vencido';
      servicePillClass = 'pill-status-red';
      serviceBarClass = 'bar-red';
      serviceProgressPct = 100;
    } else if (/pr[oó]x/i.test(sheetSrv)) {
      serviceStatus = 'PROX_SERVICE';
      serviceLabel = 'Próximo service';
      servicePillClass = 'pill-status-amber';
      serviceBarClass = 'bar-amber';
      serviceProgressPct = 86;
    } else if (/atrasad[oa]/i.test(sheetSrv)) {
      serviceStatus = 'CONTROL_KM_ATRASADO';
      serviceLabel = 'Control Km atrasado';
      servicePillClass = 'pill-status-amber';
      serviceBarClass = 'bar-gray';
      serviceProgressPct = 40;
    } else if (/al\s*d[ií]a/i.test(sheetSrv)) {
      serviceStatus = 'AL_DIA';
      serviceLabel = 'Service al día';
      servicePillClass = 'pill-status-green';
      serviceBarClass = 'bar-green';
      serviceProgressPct = 40;
    }

    // Diccionario de zonas afectadas: zoneId -> { zoneSpec, details: [], weightSum }
    var zonesCatalog = {};
    (CONFIG.MECHANICAL_ZONES || []).forEach(function (z) {
      zonesCatalog[z.id] = z;
    });

    var affectedZones = {};
    function registerZoneIssue(zoneId, detailText, weight) {
      var zSpec = zonesCatalog[zoneId];
      if (!zSpec || !detailText) return;
      if (!affectedZones[zoneId]) {
        affectedZones[zoneId] = {
          zoneId: zoneId,
          name: zSpec.name,
          shortName: zSpec.shortName,
          critical: Boolean(zSpec.critical),
          details: [],
          weight: 0
        };
      }
      var normNew = normalizeCompare(detailText);
      var exists = affectedZones[zoneId].details.some(function (existing) {
        var normEx = normalizeCompare(existing);
        return normEx === normNew || normEx.indexOf(normNew) !== -1;
      });
      if (!exists) {
        // Si el nuevo texto es más detallado y contiene uno genérico previo, reemplazarlo
        var replaced = false;
        for (var i = 0; i < affectedZones[zoneId].details.length; i++) {
          var prevNorm = normalizeCompare(affectedZones[zoneId].details[i]);
          if (normNew.indexOf(prevNorm) !== -1 && normNew.length > prevNorm.length) {
            affectedZones[zoneId].details[i] = detailText;
            replaced = true;
            break;
          }
        }
        if (!replaced) {
          affectedZones[zoneId].details.push(detailText);
        }
      }
      affectedZones[zoneId].weight = Math.max(affectedZones[zoneId].weight, weight || 14);
    }

    // 1. Parsear segmentos separados por "|" de Observaciones de Estado de Flota (Col AC)
    var obsMecSegments = splitObservationSegments(m.observacionesMec);
    var rubroSpecs = CONFIG.MAINTENANCE_RUBROS || [];
    var matchedRubroNotes = {};

    obsMecSegments.forEach(function (seg) {
      var matchedRubro = false;
      for (var r = 0; r < rubroSpecs.length; r++) {
        var rs = rubroSpecs[r];
        if (segmentMatchesRubro(seg, rs)) {
          matchedRubroNotes[rs.key] = seg;
          registerZoneIssue(rs.zone, seg, rs.weight);
          matchedRubro = true;
          break;
        }
      }
      if (!matchedRubro) {
        matchFreeTextSegmentToZones(seg, registerZoneIssue);
      }
    });

    // 2. Revisar las 16 columnas de rubros (Cols K..Z) en Estado de Flota
    var rubrosObj = m.rubros || {};
    var activeRubrosCount = 0;
    var ultServiceFechaReg = '';

    rubroSpecs.forEach(function (rs) {
      var val = rubrosObj[rs.key];
      if (!isRubroFlagged(val)) return;

      var valStr = String(val).trim();
      var parsedRubroDate = parseFlexibleDateLocal(valStr);
      var specificNote = matchedRubroNotes[rs.key];

      // En el Excel real, Col K ("Servicio de Mantenimiento") guarda la fecha del último service realizado.
      // Si es solo una fecha histórica y el service no está vencido ni tiene observación de falla, es dato informativo, no rotura en rojo.
      if (rs.key === 'servicio_mantenimiento' && parsedRubroDate && !specificNote && serviceStatus !== 'SERVICE_VENCIDO') {
        ultServiceFechaReg = formatDateAR(parsedRubroDate);
        return;
      }

      activeRubrosCount++;
      if (specificNote) {
        registerZoneIssue(rs.zone, specificNote, rs.weight);
      } else {
        var descriptive;
        if (isGenericFlagWord(valStr)) {
          descriptive = rs.label + ': Intervención / revisión pendiente';
        } else if (parsedRubroDate) {
          descriptive = rs.label + ': Intervención registrada (' + formatDateAR(parsedRubroDate) + ')';
        } else {
          descriptive = rs.label + ': ' + valStr;
        }
        registerZoneIssue(rs.zone, descriptive, rs.weight);
      }
    });

    // 3. Parsear menciones mecánicas puntuales en Observaciones de Fichas Pólizas (ej. "Patente rota + Service tren delantero")
    var obsDocSegments = splitObservationSegments(raw.observacionesDoc);
    obsDocSegments.forEach(function (seg) {
      matchFreeTextSegmentToZones(seg, registerZoneIssue);
    });

    // 4. Si el Service cada 15.000 km está VENCIDO, iluminar zona Motor/Service en ROJO
    if (serviceStatus === 'SERVICE_VENCIDO') {
      var excText = kmRestantes !== null && kmRestantes < 0
        ? 'Service preventivo 15.000 km vencido por ' + formatKm(Math.abs(kmRestantes)) + ' km'
        : 'Service preventivo 15.000 km vencido';
      registerZoneIssue('motor', excText, 28);
    }

    // Construir listado ordenado de zonas en rojo (críticas primero)
    var orderedZoneList = (CONFIG.MECHANICAL_ZONES || [])
      .map(function (z) { return affectedZones[z.id]; })
      .filter(Boolean);

    var activeZonesMap = {};
    orderedZoneList.forEach(function (zItem, idx) {
      zItem.index = idx + 1;
      activeZonesMap[zItem.zoneId] = zItem;
    });

    var brokenZoneIds = orderedZoneList.map(function (z) { return z.zoneId; });
    var hasCriticalZone = orderedZoneList.some(function (z) { return z.critical; });
    var totalIssuesCount = Math.max(orderedZoneList.length, activeRubrosCount);

    // Calcular progresión de color y porcentaje para el boceto aéreo de la tarjeta
    var fillPercent = 0;
    var severity = 'none';
    var cardBadgeLabel = 'Mec. óptima';
    var cardMicroClass = 'micro-gray';
    var modalStatusLabel = 'Sin novedades mecánicas';
    var modalPillClass = 'pill-status-green';

    if (orderedZoneList.length === 0 && serviceStatus !== 'PROX_SERVICE' && serviceStatus !== 'SERVICE_VENCIDO') {
      fillPercent = 0;
      severity = 'none';
      if (serviceStatus === 'CONTROL_KM_ATRASADO') {
        cardBadgeLabel = 'Ctrl. Km atrasado';
        cardMicroClass = 'micro-gray';
      } else {
        cardBadgeLabel = kmActual !== null ? formatKm(kmActual) + ' km · OK' : 'Mec. óptima';
        cardMicroClass = 'micro-green';
      }
      modalStatusLabel = 'Estado Óptimo';
      modalPillClass = 'pill-status-green';
    } else if (orderedZoneList.length === 0 && serviceStatus === 'PROX_SERVICE') {
      fillPercent = 34;
      severity = 'light';
      cardBadgeLabel = kmRestantes !== null ? 'Serv. en ' + formatKm(kmRestantes) + ' km' : 'Próx. Service';
      cardMicroClass = 'micro-amber';
      modalStatusLabel = 'Próximo Service';
      modalPillClass = 'pill-status-amber';
    } else if (orderedZoneList.length === 1 && !hasCriticalZone && serviceStatus !== 'SERVICE_VENCIDO') {
      fillPercent = serviceStatus === 'PROX_SERVICE' ? 60 : 50;
      severity = 'medium';
      cardBadgeLabel = orderedZoneList[0].shortName;
      cardMicroClass = 'micro-amber';
      modalStatusLabel = '1 zona con novedad';
      modalPillClass = 'pill-status-amber';
    } else if (orderedZoneList.length <= 2 && !hasCriticalZone && serviceStatus !== 'SERVICE_VENCIDO') {
      fillPercent = 68;
      severity = 'medium';
      cardBadgeLabel = orderedZoneList.length + ' rubros a revisar';
      cardMicroClass = 'micro-amber';
      modalStatusLabel = orderedZoneList.length + ' zonas con novedad';
      modalPillClass = 'pill-status-amber';
    } else if (orderedZoneList.length === 1 && (hasCriticalZone || serviceStatus === 'SERVICE_VENCIDO')) {
      fillPercent = 82;
      severity = 'high';
      cardBadgeLabel = serviceStatus === 'SERVICE_VENCIDO' ? 'Service Vencido' : orderedZoneList[0].shortName;
      cardMicroClass = 'micro-red';
      modalStatusLabel = serviceStatus === 'SERVICE_VENCIDO' ? 'Service Vencido / Alerta' : 'Intervención Requerida';
      modalPillClass = 'pill-status-red';
    } else {
      fillPercent = 100;
      severity = 'critical';
      cardBadgeLabel = totalIssuesCount + ' alertas mec.';
      cardMicroClass = 'micro-red';
      modalStatusLabel = orderedZoneList.length + ' sistemas afectados';
      modalPillClass = 'pill-status-red';
    }

    if (isOutOfService && orderedZoneList.length > 0) {
      cardBadgeLabel = 'Detenido · ' + orderedZoneList.length + ' sist.';
    }

    var searchKeywords = orderedZoneList.map(function (z) {
      return z.name + ' ' + z.details.join(' ');
    }).join(' ');

    return {
      kmActual: kmActual,
      kmUltService: kmUltService,
      proxServiceKm: proxServiceKm,
      kmRestantes: kmRestantes,
      fechaUltControl: formatAnyDateString(m.fechaUltControl),
      ultServiceFechaReg: ultServiceFechaReg,
      serviceStatus: serviceStatus,
      serviceLabel: serviceLabel,
      servicePillClass: servicePillClass,
      serviceBarClass: serviceBarClass,
      serviceProgressPct: serviceProgressPct,
      orderedZones: orderedZoneList,
      activeZonesMap: activeZonesMap,
      brokenZoneIds: brokenZoneIds,
      totalIssuesCount: totalIssuesCount,
      fillPercent: fillPercent,
      severity: severity,
      hasAnyAlert: severity !== 'none',
      isRedAlert: severity === 'high' || severity === 'critical',
      isAmberAlert: severity === 'light' || severity === 'medium',
      cardBadgeLabel: cardBadgeLabel,
      cardMicroClass: cardMicroClass,
      modalStatusLabel: modalStatusLabel,
      modalPillClass: modalPillClass,
      observacionesMec: m.observacionesMec || '',
      searchKeywords: searchKeywords
    };
  }

  function isRubroFlagged(val) {
    if (val === null || val === undefined) return false;
    if (typeof val === 'boolean') return val;
    if (typeof val === 'number') return val > 0;
    var s = String(val).trim();
    if (!s) return false;
    if (/^(no|ok|al\s*d[ií]a|0|false|-|—|s\/n|sin\s*novedad(es)?|normal|bien|n\/a)$/i.test(s)) {
      return false;
    }
    return true;
  }

  function isGenericFlagWord(s) {
    return /^(si|sí|x|1|true|pendiente|revisar|roto|falla|vencido|urgente|critico|crítico)$/i.test(s);
  }

  function splitObservationSegments(text) {
    if (!text) return [];
    return String(text)
      .split(/\s*\|\s*|\s+\+\s+|;\s*/)
      .map(function (s) { return s.trim(); })
      .filter(Boolean);
  }

  function segmentMatchesRubro(segment, rubroSpec) {
    var segNorm = normalizeCompare(segment);
    var candidates = [rubroSpec.label].concat(rubroSpec.aliases || []);
    for (var i = 0; i < candidates.length; i++) {
      var lblNorm = normalizeCompare(candidates[i]);
      if (lblNorm && (segNorm.indexOf(lblNorm + ':') === 0 || segNorm.indexOf(lblNorm + ' -') === 0)) {
        return true;
      }
    }
    return false;
  }

  function matchFreeTextSegmentToZones(segment, registerFn) {
    var rules = CONFIG.OBSERVATION_KEYWORDS || [];
    for (var i = 0; i < rules.length; i++) {
      if (rules[i].regex.test(segment)) {
        registerFn(rules[i].zone, segment, 20);
      }
    }
  }

  /* ========================================================================
     FILTRADO, KPIs Y RENDERIZADO DE LA GRILLA DE ~130 CAMIONES
     ======================================================================== */

  function applyFiltersAndRender() {
    var f = state.filters;
    var q = f.query.trim().toLowerCase();

    // Contadores por base (respetando si se incluyen terceros o no para Todas/LP/Moreno)
    var basePool = state.units;
    var countLP = 0;
    var countMoreno = 0;
    var countBlanco = 0;
    var countUnassigned = 0;
    var countAllVisiblePool = 0;

    basePool.forEach(function (u) {
      if (u.esFleteBlanco) {
        countBlanco++;
      }
      if (!u.esFleteBlanco || f.includeBlanco) {
        countAllVisiblePool++;
        if (u.base === 'La Plata') countLP++;
        else if (u.base === 'Moreno') countMoreno++;
        else countUnassigned++;
      }
    });

    dom.countBaseAll.textContent = String(countAllVisiblePool);
    dom.countBaseLP.textContent = String(countLP);
    dom.countBaseMoreno.textContent = String(countMoreno);
    dom.countBaseBlanco.textContent = String(countBlanco);
    dom.countBaseUnassigned.textContent = String(countUnassigned);
    dom.segBtnSinBase.hidden = countUnassigned === 0 && f.base !== 'SIN_BASE';

    // 1. Subconjunto filtrado por Base + Terceros + Buscador (para que los KPIs reflejen la base seleccionada)
    var kpiScopeUnits = state.units.filter(function (u) {
      if (f.base === 'FLETES_BLANCO') {
        if (!u.esFleteBlanco) return false;
      } else {
        if (u.esFleteBlanco && !f.includeBlanco) return false;
        if (f.base === 'La Plata' && u.base !== 'La Plata') return false;
        if (f.base === 'Moreno' && u.base !== 'Moreno') return false;
        if (f.base === 'SIN_BASE' && (u.base === 'La Plata' || u.base === 'Moreno')) return false;
      }

      if (q && u.searchBlob.indexOf(q) === -1) return false;
      return true;
    });

    renderKPIs(kpiScopeUnits);

    // 2. Aplicar además filtros de Estado Documental y Estado Mecánico
    state.filteredUnits = kpiScopeUnits.filter(function (u) {
      // Filtro documental
      if (f.docStatus !== 'ALL') {
        if (f.docStatus === 'VENCIDO' && u.doc.overallStatus !== 'VENCIDO') return false;
        if (f.docStatus === 'PROXIMO' && u.doc.overallStatus !== 'PROXIMO') return false;
        if (f.docStatus === 'AL_DIA' && u.doc.overallStatus !== 'AL_DIA') return false;
        if (f.docStatus === 'EN_TRAMITE' && u.doc.counts.enTramite === 0) return false;
        if (f.docStatus === 'GRIS' && u.doc.overallStatus !== 'SIN_DATOS' && u.doc.overallStatus !== 'FUERA_SERVICIO') return false;
      }

      // Filtro mecánico
      if (f.mecStatus !== 'ALL') {
        if (f.mecStatus === 'ALERTA' && !u.mec.hasAnyAlert) return false;
        if (f.mecStatus === 'ROJO' && !u.mec.isRedAlert) return false;
        if (f.mecStatus === 'AMBAR' && !u.mec.isAmberAlert) return false;
        if (f.mecStatus === 'OPTIMO' && u.mec.hasAnyAlert) return false;
      }

      return true;
    });

    var hasActiveFilters =
      f.base !== 'ALL' ||
      f.docStatus !== 'ALL' ||
      f.mecStatus !== 'ALL' ||
      q !== '' ||
      !f.includeBlanco;

    dom.visibleCountLabel.textContent =
      'Mostrando ' + state.filteredUnits.length + ' de ' + state.units.length + ' unidades';
    dom.resetFiltersBtn.hidden = !hasActiveFilters;

    syncActiveKpiHighlight();
    renderFleetSections(state.filteredUnits);
  }

  function renderKPIs(scopeUnits) {
    var total = scopeUnits.length;
    var lp = 0;
    var mor = 0;
    var blanco = 0;
    var docVenc = 0;
    var totalDocsVencCount = 0;
    var docProx = 0;
    var docAlDia = 0;
    var mecAlertas = 0;
    var mecCriticas = 0;

    scopeUnits.forEach(function (u) {
      if (u.esFleteBlanco) blanco++;
      else if (u.base === 'La Plata') lp++;
      else if (u.base === 'Moreno') mor++;

      if (u.doc.overallStatus === 'VENCIDO') {
        docVenc++;
        totalDocsVencCount += u.doc.counts.vencidos;
      } else if (u.doc.overallStatus === 'PROXIMO') {
        docProx++;
      } else if (u.doc.overallStatus === 'AL_DIA') {
        docAlDia++;
      }

      if (u.mec.hasAnyAlert) {
        mecAlertas++;
        if (u.mec.isRedAlert) mecCriticas++;
      }
    });

    dom.kpiTotal.textContent = String(total);
    var parts = [];
    if (lp > 0) parts.push(lp + ' La Plata');
    if (mor > 0) parts.push(mor + ' Moreno');
    if (blanco > 0) parts.push(blanco + ' BLANCO');
    dom.kpiTotalMeta.textContent = parts.length ? parts.join(' · ') : 'Sin unidades en filtro';

    dom.kpiDocVencida.textContent = String(docVenc);
    dom.kpiDocVencidaMeta.textContent = totalDocsVencCount > 0
      ? totalDocsVencCount + ' documentos vencidos en total'
      : 'Sin documentación vencida';

    dom.kpiDocProxima.textContent = String(docProx);
    dom.kpiDocProximaMeta.textContent = 'Ventana de alerta: ' + state.params.docAlertDays + ' días';

    dom.kpiDocAlDia.textContent = String(docAlDia);
    var pctAlDia = total > 0 ? Math.round((docAlDia / total) * 100) : 0;
    dom.kpiDocAlDiaMeta.textContent = pctAlDia + '% de las unidades evaluadas';

    dom.kpiMecAlertas.textContent = String(mecAlertas);
    dom.kpiMecAlertasMeta.textContent = mecCriticas > 0
      ? mecCriticas + ' en rojo (roturas / serv. vencido)'
      : 'Service 15.000 km y mantenimiento';
  }

  function syncActiveKpiHighlight() {
    var f = state.filters;
    var activeTag = 'none';
    if (f.docStatus === 'ALL' && f.mecStatus === 'ALL') activeTag = 'all';
    else if (f.docStatus === 'VENCIDO' && f.mecStatus === 'ALL') activeTag = 'doc:VENCIDO';
    else if (f.docStatus === 'PROXIMO' && f.mecStatus === 'ALL') activeTag = 'doc:PROXIMO';
    else if (f.docStatus === 'AL_DIA' && f.mecStatus === 'ALL') activeTag = 'doc:AL_DIA';
    else if (f.mecStatus === 'ALERTA' && f.docStatus === 'ALL') activeTag = 'mec:ALERTA';

    dom.kpiCards.forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-kpi-filter') === activeTag);
    });
  }

  /**
   * Renderiza la grilla agrupada claramente en secciones:
   * - Base La Plata
   * - Base Moreno
   * - Sin Base Asignada (si existieran filas nuevas en el Sheet sin columna Base)
   * - Fletes BLANCO / Terceros
   */
  function renderFleetSections(units) {
    if (!units.length) {
      dom.fleetSectionsContainer.innerHTML =
        '<div class="empty-state-card">' +
          '<h3>No se encontraron camiones con los filtros actuales</h3>' +
          '<p>Probá buscando otra patente o restableciendo los filtros de base y estado.</p>' +
          '<button type="button" class="btn btn-secondary" id="emptyResetBtn">Mostrar toda la flota</button>' +
        '</div>';
      var emptyBtn = document.getElementById('emptyResetBtn');
      if (emptyBtn) {
        emptyBtn.addEventListener('click', resetAllFilters);
      }
      return;
    }

    var groups = {
      laPlata: [],
      moreno: [],
      sinBase: [],
      blanco: []
    };

    units.forEach(function (u) {
      if (u.esFleteBlanco && state.filters.base !== 'La Plata' && state.filters.base !== 'Moreno') {
        groups.blanco.push(u);
      } else if (u.base === 'La Plata') {
        groups.laPlata.push(u);
      } else if (u.base === 'Moreno') {
        groups.moreno.push(u);
      } else {
        groups.sinBase.push(u);
      }
    });

    var sectionSpecs = [
      { key: 'laPlata', title: 'Base La Plata', cssClass: 'base-lp', list: groups.laPlata },
      { key: 'moreno',  title: 'Base Moreno',   cssClass: 'base-moreno', list: groups.moreno },
      { key: 'sinBase', title: CONFIG.UNASSIGNED_BASE_LABEL || 'Sin Base Asignada', cssClass: 'base-sin', list: groups.sinBase },
      { key: 'blanco',  title: 'Fletes BLANCO · Unidades Adicionales', cssClass: 'base-blanco', list: groups.blanco }
    ];

    var htmlParts = [];
    sectionSpecs.forEach(function (sec) {
      if (!sec.list.length) return;
      htmlParts.push(renderSingleSectionHTML(sec));
    });

    dom.fleetSectionsContainer.innerHTML = htmlParts.join('\n');
  }

  function renderSingleSectionHTML(sec) {
    var venc = 0;
    var prox = 0;
    var mecRed = 0;

    sec.list.forEach(function (u) {
      if (u.doc.overallStatus === 'VENCIDO') venc++;
      else if (u.doc.overallStatus === 'PROXIMO') prox++;
      if (u.mec.isRedAlert) mecRed++;
    });

    var cardsHtml = sec.list.map(renderTruckCardHTML).join('\n');

    return [
      '<section class="base-section ' + sec.cssClass + '">',
      '  <div class="base-section-header">',
      '    <div class="base-title-group">',
      '      <span class="base-indicator-pill" aria-hidden="true"></span>',
      '      <h2 class="base-section-title">' + escapeHtml(sec.title) + '</h2>',
      '      <span class="base-unit-count">' + sec.list.length + (sec.list.length === 1 ? ' móvil' : ' móviles') + '</span>',
      '    </div>',
      '    <div class="base-mini-stats">',
      (venc > 0 ? '<span class="mini-stat-pill text-red">' + venc + ' doc. vencida</span>' : ''),
      (prox > 0 ? '<span class="mini-stat-pill text-amber">' + prox + ' próx. vencer</span>' : ''),
      (mecRed > 0 ? '<span class="mini-stat-pill text-red">' + mecRed + ' alerta mec. roja</span>' : '<span class="mini-stat-pill text-green">Mecánica controlada</span>'),
      '    </div>',
      '  </div>',
      '  <div class="trucks-grid">',
      cardsHtml,
      '  </div>',
      '</section>'
    ].join('\n');
  }

  function renderTruckCardHTML(unit) {
    var baseTagClass = unit.esFleteBlanco
      ? 'tag-blanco'
      : (unit.base === 'La Plata' ? 'tag-lp' : (unit.base === 'Moreno' ? 'tag-moreno' : 'tag-sin'));

    var baseShort = unit.esFleteBlanco
      ? (unit.base ? 'BL · ' + (unit.base === 'La Plata' ? 'LP' : 'MOR') : 'BLANCO')
      : (unit.base === 'La Plata' ? 'LP' : (unit.base === 'Moreno' ? 'MOR' : 'S/B'));

    var truckSvg = window.TruckSVGs.renderTopDownTruckSVG({
      uid: unit.dominioKey,
      fillPercent: unit.mec.fillPercent,
      severity: unit.mec.severity,
      brokenZones: unit.mec.brokenZoneIds
    });

    var outClass = unit.doc.isOutOfService ? ' is-out-of-service' : '';

    return [
      '<article class="truck-card ' + unit.doc.cardColorClass + outClass + '" tabindex="0" role="button"',
      '  data-dominio-key="' + escapeAttr(unit.dominioKey) + '"',
      '  aria-label="Camión ' + escapeAttr(unit.dominio) + ', ' + escapeAttr(unit.doc.badgeLabel) + ', ' + escapeAttr(unit.mec.cardBadgeLabel) + '">',
      '  <div class="card-top-row">',
      '    <span class="plate-badge">' + escapeHtml(unit.dominio) + '</span>',
      '    <span class="card-base-tag ' + baseTagClass + '">' + escapeHtml(baseShort) + '</span>',
      '  </div>',
      '  <div class="card-truck-visual">',
      truckSvg,
      '  </div>',
      '  <div class="card-model-line" title="' + escapeAttr(unit.vehiculo + ' · ' + unit.modelo) + '">',
      escapeHtml(unit.shortVehiculo + ' · ' + unit.modelo),
      '  </div>',
      '  <div class="card-footer-badges">',
      '    <span class="card-micro-pill ' + unit.doc.microClass + '" title="Estado Documental">' + escapeHtml(unit.doc.badgeLabel) + '</span>',
      '    <span class="card-micro-pill ' + unit.mec.cardMicroClass + '" title="Estado Mecánico / Service">' + escapeHtml(unit.mec.cardBadgeLabel) + '</span>',
      '  </div>',
      '</article>'
    ].join('\n');
  }

  /* ========================================================================
     MODAL DETALLE DEL CAMIÓN (2 COLUMNAS: MECÁNICA SVG 3/4 + DOCUMENTOS)
     ======================================================================== */

  function openTruckModal(dominioKey) {
    var unit = findUnitByKey(dominioKey);
    if (!unit) return;
    state.selectedDominioKey = unit.dominioKey;
    renderTruckModal(unit);
    dom.truckModalBackdrop.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeTruckModal() {
    dom.truckModalBackdrop.hidden = true;
    state.selectedDominioKey = null;
    if (dom.settingsModalBackdrop.hidden) {
      document.body.style.overflow = '';
    }
  }

  function navigateModalTruck(direction) {
    if (!state.selectedDominioKey || !state.filteredUnits.length) return;
    var idx = -1;
    for (var i = 0; i < state.filteredUnits.length; i++) {
      if (state.filteredUnits[i].dominioKey === state.selectedDominioKey) {
        idx = i;
        break;
      }
    }
    if (idx === -1) return;
    var nextIdx = (idx + direction + state.filteredUnits.length) % state.filteredUnits.length;
    var nextUnit = state.filteredUnits[nextIdx];
    state.selectedDominioKey = nextUnit.dominioKey;
    renderTruckModal(nextUnit);
  }

  function renderTruckModal(unit) {
    // 1. Encabezado principal
    dom.modalDominioTitle.textContent = unit.dominio;
    dom.modalVehiculoTitle.textContent = unit.vehiculo;
    dom.modalModeloBadge.textContent = 'Modelo ' + unit.modelo;
    dom.modalGrupoBadge.hidden = !unit.esFleteBlanco;
    dom.modalFueraServicioBadge.hidden = !unit.doc.isOutOfService;
    dom.modalSubSpecs.textContent = [unit.tipo, unit.uso, 'Fila Sheet #' + unit.rowNumber].filter(Boolean).join(' · ');
    dom.modalBaseAssignSelect.value = (unit.base === 'La Plata' || unit.base === 'Moreno') ? unit.base : '';

    // 2. Tira de datos técnicos y seguro
    var telHtml = unit.telefono
      ? '<a href="tel:' + escapeAttr(unit.telefono.replace(/\s+/g, '')) + '">' + escapeHtml(unit.telefono) + '</a>'
      : '—';

    dom.modalTechStrip.innerHTML = [
      techItemHTML('Nro. Motor', unit.nroMotor, true),
      techItemHTML('Chasis / VIN', unit.chasis, true),
      '<div class="tech-item"><span class="tech-label">Teléfono</span><span class="tech-val">' + telHtml + '</span></div>',
      techItemHTML('Nro. Póliza', (unit.seguro && unit.seguro.nroPoliza) || '—', true),
      techItemHTML('Ref. Seguro', (unit.seguro && unit.seguro.ref) || '—', false),
      techItemHTML('Tomador', (unit.seguro && unit.seguro.tomador) || '—', false)
    ].join('');

    // 3. COLUMNA IZQUIERDA — Diagnóstico Visual Mecánico (Boceto 3/4 Blanco + Rojo)
    dom.modalMechStatusBadge.textContent = unit.mec.modalStatusLabel;
    dom.modalMechStatusBadge.className = 'status-pill ' + unit.mec.modalPillClass;

    dom.modalAtego34Container.innerHTML = window.TruckSVGs.renderDetailedAtego34SVG({
      dominio: unit.dominio,
      activeZonesMap: unit.mec.activeZonesMap
    });

    // Tarjeta de Service cada 15.000 km
    var kmActStr = unit.mec.kmActual !== null ? formatKm(unit.mec.kmActual) + ' km' : 'Sin dato';
    var kmUltStr = unit.mec.kmUltService !== null ? formatKm(unit.mec.kmUltService) + ' km' : '—';
    var kmProxStr = unit.mec.proxServiceKm !== null ? formatKm(unit.mec.proxServiceKm) + ' km' : '—';
    var kmRestStr = unit.mec.kmRestantes !== null
      ? (unit.mec.kmRestantes < 0
          ? 'Excedido ' + formatKm(Math.abs(unit.mec.kmRestantes)) + ' km'
          : formatKm(unit.mec.kmRestantes) + ' km')
      : '—';

    dom.modalServiceBox.innerHTML = [
      '<div class="service-top-row">',
      '  <span class="service-title">Service Preventivo (cada ' + formatKm(state.params.serviceIntervalKm) + ' km)</span>',
      '  <span class="status-pill ' + unit.mec.servicePillClass + '">' + escapeHtml(unit.mec.serviceLabel) + '</span>',
      '</div>',
      '<div class="service-progress-track">',
      '  <div class="service-progress-bar ' + unit.mec.serviceBarClass + '" style="width:' + unit.mec.serviceProgressPct + '%"></div>',
      '</div>',
      '<div class="service-metrics-grid">',
      '  <div class="srv-metric"><span>Km Actual</span><strong>' + escapeHtml(kmActStr) + '</strong></div>',
      '  <div class="srv-metric"><span>Últ. Service</span><strong>' + escapeHtml(kmUltStr) + '</strong></div>',
      '  <div class="srv-metric"><span>Próx. Service</span><strong>' + escapeHtml(kmProxStr) + '</strong></div>',
      '  <div class="srv-metric"><span>Restantes / Ctrl.</span><strong class="' + (unit.mec.kmRestantes !== null && unit.mec.kmRestantes < 0 ? 'text-red' : '') + '">' + escapeHtml(kmRestStr) + '</strong></div>',
      '</div>'
    ].join('\n');

    // Lista explicativa de qué tiene roto o intervenido cada zona en ROJO
    var zones = unit.mec.orderedZones;
    dom.modalFaultCountLabel.textContent = zones.length === 0
      ? '0 zonas afectadas'
      : (zones.length === 1 ? '1 zona en rojo' : zones.length + ' zonas en rojo');

    if (zones.length === 0) {
      dom.modalMechIssuesList.innerHTML =
        '<div class="mech-clean-card">' +
          '<span>✓</span>' +
          '<span>Boceto sin alertas en rojo: la unidad no registra roturas ni arreglos mecánicos pendientes en Estado de Flota.</span>' +
        '</div>';
    } else {
      dom.modalMechIssuesList.innerHTML = zones.map(function (z) {
        var bullets = z.details.map(function (d) {
          return '<li>' + escapeHtml(d) + '</li>';
        }).join('');
        return (
          '<div class="mech-issue-item" data-zone="' + escapeAttr(z.zoneId) + '">' +
            '<span class="issue-index-badge">' + z.index + '</span>' +
            '<div class="issue-body">' +
              '<h5 class="issue-zone-title">' + escapeHtml(z.name) + '</h5>' +
              '<ul class="issue-details-list">' + bullets + '</ul>' +
            '</div>' +
          '</div>'
        );
      }).join('\n');
    }

    bindModalSvgCrossHighlight();

    // 4. COLUMNA DERECHA — Estado Documental y 14 Habilitaciones (Formato Texto)
    dom.modalDocStatusBadge.textContent = unit.doc.badgeLabel;
    dom.modalDocStatusBadge.className = 'status-pill ' + unit.doc.pillClass;

    var c = unit.doc.counts;
    dom.modalDocCountersStrip.innerHTML = [
      '<span class="doc-counter-chip text-red">Vencidos: <strong>' + c.vencidos + '</strong></span>',
      '<span class="doc-counter-chip text-amber">Próx. ≤ ' + state.params.docAlertDays + 'd: <strong>' + c.proximos + '</strong></span>',
      (c.enTramite > 0 ? '<span class="doc-counter-chip" style="color:var(--apple-blue)">En trámite: <strong>' + c.enTramite + '</strong></span>' : ''),
      '<span class="doc-counter-chip text-green">Al día: <strong>' + c.alDia + '</strong></span>',
      '<span class="doc-counter-chip" style="color:var(--text-tertiary)">Sin dato: <strong>' + c.sinDato + '</strong></span>'
    ].join('');

    dom.modalDocsList.innerHTML = unit.doc.items.map(renderDocRowHTML).join('\n');

    // Observaciones inferiores
    var obsLines = [];
    if (unit.observacionesDoc) {
      obsLines.push('<p class="obs-line"><strong>Documentación / General:</strong> ' + escapeHtml(unit.observacionesDoc) + '</p>');
    }
    if (unit.mec.observacionesMec) {
      obsLines.push('<p class="obs-line"><strong>Taller / Flota:</strong> ' + escapeHtml(unit.mec.observacionesMec) + '</p>');
    }
    if (unit.mec.ultServiceFechaReg) {
      obsLines.push('<p class="obs-line"><strong>Último service registrado:</strong> ' + escapeHtml(unit.mec.ultServiceFechaReg) + '</p>');
    }
    if (unit.mec.fechaUltControl && unit.mec.fechaUltControl !== '—') {
      obsLines.push('<p class="obs-line"><strong>Último control kilometraje:</strong> ' + escapeHtml(unit.mec.fechaUltControl) + '</p>');
    }

    dom.modalObservationsContent.innerHTML = obsLines.length
      ? obsLines.join('')
      : '<span class="obs-empty">Sin observaciones adicionales registradas en planilla.</span>';
  }

  function renderDocRowHTML(item) {
    var rowMod = '';
    var barClass = 'bg-gray';
    var tagClass = 'tag-sindato';

    if (item.status === 'VENCIDO') {
      rowMod = ' is-vencido';
      barClass = 'bg-red';
      tagClass = 'tag-vencido';
    } else if (item.status === 'PROXIMO') {
      rowMod = ' is-proximo';
      barClass = 'bg-amber';
      tagClass = 'tag-proximo';
    } else if (item.status === 'EN_TRAMITE') {
      barClass = 'bg-gray';
      tagClass = 'tag-tramite';
    } else if (item.status === 'AL_DIA') {
      barClass = 'bg-green';
      tagClass = 'tag-aldia';
    }

    return [
      '<div class="doc-row' + rowMod + '">',
      '  <div class="doc-row-left">',
      '    <span class="doc-status-bar ' + barClass + '" style="' + (item.status === 'EN_TRAMITE' ? 'background:var(--apple-blue)' : '') + '"></span>',
      '    <div class="doc-name-wrap">',
      '      <span class="doc-name">' + escapeHtml(item.label) + '</span>',
      '      <span class="doc-cat">' + escapeHtml(item.category) + ' · Col. ' + escapeHtml(item.col) + '</span>',
      '    </div>',
      '  </div>',
      '  <div class="doc-row-right">',
      '    <span class="doc-date-str">' + escapeHtml(item.formattedDate) + '</span>',
      '    <span class="doc-rel-tag ' + tagClass + '">' + escapeHtml(item.relativeText) + '</span>',
      '  </div>',
      '</div>'
    ].join('\n');
  }

  function techItemHTML(label, val, mono) {
    return (
      '<div class="tech-item">' +
        '<span class="tech-label">' + escapeHtml(label) + '</span>' +
        '<span class="tech-val' + (mono ? ' is-mono' : '') + '" title="' + escapeAttr(val) + '">' + escapeHtml(val || '—') + '</span>' +
      '</div>'
    );
  }

  /**
   * Vincula el hover/click entre las partes en ROJO del SVG 3/4 Atego y la lista explicativa.
   */
  function bindModalSvgCrossHighlight() {
    var svgEl = dom.modalAtego34Container.querySelector('.atego-34-svg');
    if (!svgEl) return;

    function setZoneFocus(zoneId) {
      if (!zoneId) {
        svgEl.classList.remove('has-focus');
        Array.prototype.forEach.call(svgEl.querySelectorAll('.atego-zone.is-focused'), function (el) {
          el.classList.remove('is-focused');
        });
        Array.prototype.forEach.call(dom.modalMechIssuesList.querySelectorAll('.mech-issue-item.is-focused'), function (el) {
          el.classList.remove('is-focused');
        });
        return;
      }

      svgEl.classList.add('has-focus');
      Array.prototype.forEach.call(svgEl.querySelectorAll('.atego-zone'), function (el) {
        el.classList.toggle('is-focused', el.getAttribute('data-zone') === zoneId);
      });
      Array.prototype.forEach.call(dom.modalMechIssuesList.querySelectorAll('.mech-issue-item'), function (el) {
        el.classList.toggle('is-focused', el.getAttribute('data-zone') === zoneId);
      });
    }

    Array.prototype.forEach.call(dom.modalMechIssuesList.querySelectorAll('.mech-issue-item'), function (card) {
      var z = card.getAttribute('data-zone');
      card.addEventListener('mouseenter', function () { setZoneFocus(z); });
      card.addEventListener('mouseleave', function () { setZoneFocus(null); });
    });

    Array.prototype.forEach.call(svgEl.querySelectorAll('.atego-zone.is-broken, .atego-callout-pin'), function (node) {
      var z = node.getAttribute('data-zone');
      node.addEventListener('mouseenter', function () { setZoneFocus(z); });
      node.addEventListener('mouseleave', function () { setZoneFocus(null); });
      node.addEventListener('click', function () {
        var targetItem = dom.modalMechIssuesList.querySelector('.mech-issue-item[data-zone="' + z + '"]');
        if (targetItem) {
          targetItem.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          setZoneFocus(z);
        }
      });
    });
  }

  /* ========================================================================
     EVENTOS DE INTERFAZ Y TECLADO
     ======================================================================== */

  function bindEvents() {
    // Buscador instantáneo
    dom.searchInput.addEventListener('input', function () {
      state.filters.query = dom.searchInput.value;
      dom.clearSearchBtn.hidden = !state.filters.query;
      applyFiltersAndRender();
    });

    dom.clearSearchBtn.addEventListener('click', function () {
      dom.searchInput.value = '';
      state.filters.query = '';
      dom.clearSearchBtn.hidden = true;
      dom.searchInput.focus();
      applyFiltersAndRender();
    });

    // Botón Actualizar manual
    dom.refreshBtn.addEventListener('click', function () {
      loadFleetData(true);
    });

    // Segmented Control por Base
    dom.baseSegmented.addEventListener('click', function (e) {
      var btn = e.target.closest('.seg-btn');
      if (!btn) return;
      var newBase = btn.getAttribute('data-base');
      setBaseFilter(newBase);
    });

    // Selectores Documental y Mecánico
    dom.docFilterSelect.addEventListener('change', function () {
      state.filters.docStatus = dom.docFilterSelect.value;
      applyFiltersAndRender();
    });

    dom.mecFilterSelect.addEventListener('change', function () {
      state.filters.mecStatus = dom.mecFilterSelect.value;
      applyFiltersAndRender();
    });

    // Toggle incluir terceros Fletes BLANCO
    dom.includeBlancoToggle.addEventListener('change', function () {
      state.filters.includeBlanco = dom.includeBlancoToggle.checked;
      localStorage.setItem(STORAGE_KEYS.INCLUDE_BLANCO, state.filters.includeBlanco ? '1' : '0');
      if (!state.filters.includeBlanco && state.filters.base === 'FLETES_BLANCO') {
        setBaseFilter('ALL');
      } else {
        applyFiltersAndRender();
      }
    });

    // Densidad Estándar vs Playa 130
    dom.densityBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var d = btn.getAttribute('data-density');
        state.density = d;
        localStorage.setItem(STORAGE_KEYS.DENSITY, d);
        applyDensityUI(d);
      });
    });

    // KPIs interactivos como atajos de filtrado
    dom.kpiCards.forEach(function (card) {
      card.addEventListener('click', function () {
        var spec = card.getAttribute('data-kpi-filter');
        if (spec === 'all') {
          state.filters.docStatus = 'ALL';
          state.filters.mecStatus = 'ALL';
        } else if (spec.indexOf('doc:') === 0) {
          var targetDoc = spec.split(':')[1];
          state.filters.docStatus = (state.filters.docStatus === targetDoc && state.filters.mecStatus === 'ALL') ? 'ALL' : targetDoc;
          state.filters.mecStatus = 'ALL';
        } else if (spec === 'mec:ALERTA') {
          state.filters.mecStatus = (state.filters.mecStatus === 'ALERTA' && state.filters.docStatus === 'ALL') ? 'ALL' : 'ALERTA';
          state.filters.docStatus = 'ALL';
        }
        dom.docFilterSelect.value = state.filters.docStatus;
        dom.mecFilterSelect.value = state.filters.mecStatus;
        applyFiltersAndRender();
      });
    });

    dom.resetFiltersBtn.addEventListener('click', resetAllFilters);

    // Click / Enter sobre una tarjeta de camión en la grilla
    dom.fleetSectionsContainer.addEventListener('click', function (e) {
      var card = e.target.closest('.truck-card');
      if (!card) return;
      openTruckModal(card.getAttribute('data-dominio-key'));
    });

    dom.fleetSectionsContainer.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        var card = e.target.closest('.truck-card');
        if (card) {
          e.preventDefault();
          openTruckModal(card.getAttribute('data-dominio-key'));
        }
      }
    });

    // Controles del Modal de Camión
    dom.closeTruckModalBtn.addEventListener('click', closeTruckModal);
    dom.truckModalBackdrop.addEventListener('click', function (e) {
      if (e.target === dom.truckModalBackdrop) closeTruckModal();
    });
    dom.prevTruckBtn.addEventListener('click', function () { navigateModalTruck(-1); });
    dom.nextTruckBtn.addEventListener('click', function () { navigateModalTruck(1); });

    // Cambio / asignación manual de Base para una unidad
    dom.modalBaseAssignSelect.addEventListener('change', function () {
      if (!state.selectedDominioKey) return;
      var newBase = dom.modalBaseAssignSelect.value;
      state.localBaseOverrides[state.selectedDominioKey] = newBase;
      localStorage.setItem(STORAGE_KEYS.BASE_OVERRIDES, JSON.stringify(state.localBaseOverrides));
      if (state.rawPayload) {
        ingestPayload(state.rawPayload, state.isDemo);
      }
    });

    // Modal de Configuración de Google Sheets
    dom.openSettingsBtn.addEventListener('click', openSettingsModal);
    dom.closeSettingsModalBtn.addEventListener('click', closeSettingsModal);
    dom.settingsModalBackdrop.addEventListener('click', function (e) {
      if (e.target === dom.settingsModalBackdrop) closeSettingsModal();
    });

    dom.saveScriptUrlBtn.addEventListener('click', function () {
      var url = dom.scriptUrlInput.value.trim();
      if (!url) {
        showSettingsFeedback('Ingresá una URL válida de Google Apps Script o elegí "Usar Modo Demo".', false);
        return;
      }
      localStorage.setItem(STORAGE_KEYS.SCRIPT_URL, url);
      showSettingsFeedback('URL guardada. Sincronizando con Google Sheets...', true);
      loadFleetData(true);
      setTimeout(closeSettingsModal, 650);
    });

    dom.useDemoModeBtn.addEventListener('click', function () {
      localStorage.removeItem(STORAGE_KEYS.SCRIPT_URL);
      dom.scriptUrlInput.value = '';
      var demoPayload = window.DemoFleetData.buildDemoPayload();
      ingestPayload(demoPayload, true);
      hideAlertBanner();
      closeSettingsModal();
    });

    dom.clearLocalBaseBtn.addEventListener('click', function () {
      state.localBaseOverrides = {};
      localStorage.removeItem(STORAGE_KEYS.BASE_OVERRIDES);
      if (state.rawPayload) {
        ingestPayload(state.rawPayload, state.isDemo);
      }
      showSettingsFeedback('Se restablecieron las asignaciones locales de base.', true);
    });

    // Atajos globales de teclado
    document.addEventListener('keydown', function (e) {
      if (!dom.truckModalBackdrop.hidden) {
        if (e.key === 'Escape') {
          closeTruckModal();
        } else if (e.key === 'ArrowLeft' && document.activeElement !== dom.modalBaseAssignSelect) {
          navigateModalTruck(-1);
        } else if (e.key === 'ArrowRight' && document.activeElement !== dom.modalBaseAssignSelect) {
          navigateModalTruck(1);
        }
        return;
      }

      if (!dom.settingsModalBackdrop.hidden) {
        if (e.key === 'Escape') closeSettingsModal();
        return;
      }

      var tag = (document.activeElement && document.activeElement.tagName) || '';
      var isTyping = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';

      if ((e.key === '/' && !isTyping) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        dom.searchInput.focus();
        dom.searchInput.select();
      } else if (e.key === 'Escape' && document.activeElement === dom.searchInput && dom.searchInput.value) {
        dom.clearSearchBtn.click();
      }
    });
  }

  function setBaseFilter(newBase) {
    state.filters.base = newBase;
    Array.prototype.forEach.call(dom.baseSegmented.querySelectorAll('.seg-btn'), function (b) {
      var active = b.getAttribute('data-base') === newBase;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    applyFiltersAndRender();
  }

  function resetAllFilters() {
    state.filters.query = '';
    state.filters.docStatus = 'ALL';
    state.filters.mecStatus = 'ALL';
    state.filters.includeBlanco = true;

    dom.searchInput.value = '';
    dom.clearSearchBtn.hidden = true;
    dom.docFilterSelect.value = 'ALL';
    dom.mecFilterSelect.value = 'ALL';
    dom.includeBlancoToggle.checked = true;
    localStorage.setItem(STORAGE_KEYS.INCLUDE_BLANCO, '1');

    setBaseFilter('ALL');
  }

  function applyDensityUI(density) {
    var isCompact = density === 'compact';
    dom.fleetSectionsContainer.classList.toggle('is-compact', isCompact);
    dom.densityBtns.forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-density') === density);
    });
  }

  function openSettingsModal() {
    dom.scriptUrlInput.value = getConfiguredScriptUrl();
    dom.settingsTestFeedback.hidden = true;
    dom.settingsModalBackdrop.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeSettingsModal() {
    dom.settingsModalBackdrop.hidden = true;
    if (dom.truckModalBackdrop.hidden) {
      document.body.style.overflow = '';
    }
  }

  function showSettingsFeedback(msg, isOk) {
    dom.settingsTestFeedback.textContent = msg;
    dom.settingsTestFeedback.className = 'settings-feedback ' + (isOk ? 'is-ok' : 'is-err');
    dom.settingsTestFeedback.hidden = false;
  }

  function showAlertBanner(msg) {
    dom.alertBanner.textContent = msg;
    dom.alertBanner.hidden = false;
  }

  function hideAlertBanner() {
    dom.alertBanner.hidden = true;
  }

  /* ========================================================================
     UTILIDADES DE FECHAS, FORMATO Y SANITIZACIÓN
     ======================================================================== */

  function getBrowserTodayMidnight() {
    var now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  /**
   * Parsea fechas ISO ("YYYY-MM-DD") o formato argentino ("DD/MM/YYYY", "D/M/YY")
   * construyendo la fecha en zona horaria local a medianoche para evitar desfases UTC.
   */
  function parseFlexibleDateLocal(str) {
    if (!str) return null;
    var s = String(str).replace(/\*+$/g, '').trim();

    // 1. ISO YYYY-MM-DD (o YYYY-MM-DDTHH:mm:ss...)
    var isoMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (isoMatch) {
      var y1 = parseInt(isoMatch[1], 10);
      var m1 = parseInt(isoMatch[2], 10);
      var d1 = parseInt(isoMatch[3], 10);
      return buildValidLocalDate(y1, m1, d1);
    }

    // 2. Argentino DD/MM/YYYY o DD-MM-YY (con fallback M/D/YYYY si la segunda parte > 12)
    var arMatch = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
    if (arMatch) {
      var d2 = parseInt(arMatch[1], 10);
      var m2 = parseInt(arMatch[2], 10);
      var y2 = parseInt(arMatch[3], 10);
      if (y2 < 100) y2 += 2000;
      var parsedAR = buildValidLocalDate(y2, m2, d2);
      if (parsedAR) return parsedAR;
      if (m2 > 12 && d2 <= 12) {
        return buildValidLocalDate(y2, d2, m2);
      }
    }

    return null;
  }

  function buildValidLocalDate(year, month, day) {
    if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
      return null;
    }
    var dt = new Date(year, month - 1, day);
    if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) {
      return null;
    }
    return dt;
  }

  function formatDateAR(dateObj) {
    var dd = String(dateObj.getDate()).padStart(2, '0');
    var mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    var yyyy = dateObj.getFullYear();
    return dd + '/' + mm + '/' + yyyy;
  }

  function formatAnyDateString(str) {
    if (!str) return '—';
    var parsed = parseFlexibleDateLocal(str);
    return parsed ? formatDateAR(parsed) : String(str);
  }

  function formatKm(num) {
    return Number(num).toLocaleString('es-AR');
  }

  function shortenVehicleName(name) {
    var s = String(name || 'Atego').trim();
    return s.replace(/^mercedes[-\s]*benz\s+/i, '');
  }

  function normalizeDominioKey(str) {
    return String(str || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  function normalizeBaseLabel(val) {
    var s = normalizeCompare(val);
    if (!s) return '';
    if (s.indexOf('plata') !== -1 || s === 'lp') return 'La Plata';
    if (s.indexOf('moreno') !== -1 || s === 'mor') return 'Moreno';
    return String(val).trim();
  }

  function normalizeCompare(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function findUnitByKey(dominioKey) {
    for (var i = 0; i < state.units.length; i++) {
      if (state.units[i].dominioKey === dominioKey) return state.units[i];
    }
    return null;
  }

  function isFiniteNumber(v) {
    return typeof v === 'number' && !isNaN(v) && isFinite(v);
  }

  function loadJsonStorage(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function loadBoolStorage(key, fallback) {
    var v = localStorage.getItem(key);
    if (v === null) return fallback;
    return v === '1' || v === 'true';
  }

  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeAttr(str) {
    return escapeHtml(str).replace(/'/g, '&#39;');
  }
})();
