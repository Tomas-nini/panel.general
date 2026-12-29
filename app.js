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
    INCLUDE_BLANCO: 'atego_fleet_include_blanco_v1',
    FUERA_SERVICIO: 'atego_fleet_fuera_servicio_v1'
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
      base: 'ALL',          // 'ALL' | 'La Plata' | 'Moreno' | 'FLETES_BLANCO' | 'SIN_BASE' | 'FUERA_SERVICIO'
      docStatus: 'ALL',     // 'ALL' | 'VENCIDO' | 'PROXIMO' | 'AL_DIA' | 'EN_TRAMITE' | 'GRIS'
      mecStatus: 'ALL',     // 'ALL' | 'ALERTA' | 'ROJO' | 'AMBAR' | 'OPTIMO'
      includeBlanco: loadBoolStorage(STORAGE_KEYS.INCLUDE_BLANCO, true)
    },
    density: localStorage.getItem(STORAGE_KEYS.DENSITY) || 'comfort',
    localBaseOverrides: loadJsonStorage(STORAGE_KEYS.BASE_OVERRIDES, {}),
    // Lista manual de dominios fuera de servicio: { DOMINIOKEY: true }
    fueraServicio: listToKeyMap(loadJsonStorage(STORAGE_KEYS.FUERA_SERVICIO, [])),
    fueraServicioFromSheet: false,
    fsSaving: false,
    selectedDominioKey: null,
    autoRefreshTimer: null
  };

  // Referencias al DOM
  var dom = {};

  document.addEventListener('DOMContentLoaded', init);

  /* ------------------------------------------------------------------------
     API pública mínima para los módulos adicionales (rto.js, sidebar.js)
     ------------------------------------------------------------------------ */
  window.FleetApp = {
    getUnits: function () { return state.units; },
    getPayload: function () { return state.rawPayload; },
    getParams: function () { return state.params; },
    isDemo: function () { return state.isDemo; },
    isLoading: function () { return state.isLoading; },
    getScriptUrl: function () { return getConfiguredScriptUrl(); },
    isFueraServicio: function (dominioKey) { return Boolean(state.fueraServicio[dominioKey]); },
    findUnit: function (dominioKey) { return findUnitByKey(dominioKey); },
    openTruck: function (dominioKey) { openTruckModal(dominioKey); },
    reload: function () { loadFleetData(true); },
    postAction: function (body) {
      var url = getConfiguredScriptUrl();
      if (!url || state.isDemo) {
        return Promise.reject(new Error('Modo Demo: sin conexión con la planilla'));
      }
      return window.PanelAcceso.fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(body)
      }).then(function (resp) { return resp.json(); }).then(function (data) {
        if (!data || data.ok === false) throw new Error((data && data.error) || 'Respuesta inválida');
        return data;
      });
    },
    utils: {
      parseDate: function (s) { return parseFlexibleDateLocal(s); },
      formatDate: function (d) { return formatDateAR(d); },
      today: function () { return getBrowserTodayMidnight(); },
      escapeHtml: function (s) { return escapeHtml(s); },
      escapeAttr: function (s) { return escapeAttr(s); },
      normalizeKey: function (s) { return normalizeDominioKey(s); },
      setBtnState: setBtnState
    }
  };

  // Estado de guardado dentro del botón: 'loading' | 'saved' | '' (vuelve al texto original)
  function setBtnState(btn, mode) {
    clearTimeout(btn._stateTimer);
    // Si otro código ya cambió el texto, se respeta ese texto
    if (btn._stateText && btn.textContent === btn._stateText) btn.textContent = btn._label;
    btn._stateText = '';
    btn.classList.remove('is-loading', 'is-saved');
    btn.style.minWidth = '';
    btn.disabled = Boolean(mode);
    if (!mode) return;
    btn._label = btn.textContent;
    btn._stateText = mode === 'loading' ? 'Guardando…' : 'Guardado ✓';
    btn.style.minWidth = btn.offsetWidth + 'px';
    btn.classList.add('is-' + mode);
    btn.textContent = btn._stateText;
    if (mode === 'saved') btn._stateTimer = setTimeout(function () { setBtnState(btn, ''); }, 1200);
  }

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

    dom.kpiCards = Array.prototype.slice.call(document.querySelectorAll('#viewPanel .kpi-card'));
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
    dom.segBtnFueraServicio = document.getElementById('segBtnFueraServicio');
    dom.countBaseFS = document.getElementById('countBaseFS');

    // Lista Fuera de Servicio
    dom.openFsModalBtn = document.getElementById('openFsModalBtn');
    dom.fsTopbarCount = document.getElementById('fsTopbarCount');
    dom.fsModalBackdrop = document.getElementById('fsModalBackdrop');
    dom.closeFsModalBtn = document.getElementById('closeFsModalBtn');
    dom.fsDominioInput = document.getElementById('fsDominioInput');
    dom.fsAddBtn = document.getElementById('fsAddBtn');
    dom.fsList = document.getElementById('fsList');
    dom.fsFeedback = document.getElementById('fsFeedback');
    dom.fsSourceHelp = document.getElementById('fsSourceHelp');
    dom.modalToggleFsBtn = document.getElementById('modalToggleFsBtn');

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
    dom.modalChecklistCountersStrip = document.getElementById('modalChecklistCountersStrip');
    dom.modalAtego34Container = document.getElementById('modalAtego34Container');
    dom.modalServiceBox = document.getElementById('modalServiceBox');
    dom.modalFaultCountLabel = document.getElementById('modalFaultCountLabel');
    dom.modalMechIssuesList = document.getElementById('modalMechIssuesList');
    dom.modalFullChecklistContainer = document.getElementById('modalFullChecklistContainer');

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

    window.PanelAcceso.fetch(fetchUrl, { method: 'GET', cache: 'no-store' })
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

    // Lista manual de Fuera de Servicio guardada en la planilla (pestaña "Fuera de Servicio")
    if (!state.isDemo && Array.isArray(payload.fueraServicioManual) && !state.fsSaving) {
      state.fueraServicio = listToKeyMap(payload.fueraServicioManual);
      state.fueraServicioFromSheet = true;
      localStorage.setItem(STORAGE_KEYS.FUERA_SERVICIO, JSON.stringify(getFueraServicioList()));
    } else if (state.isDemo || !Array.isArray(payload.fueraServicioManual)) {
      state.fueraServicioFromSheet = false;
    }

    var todayMidnight = getBrowserTodayMidnight();
    state.units = (payload.units || []).map(function (rawUnit, idx) {
      return enrichUnit(rawUnit, idx, todayMidnight);
    });

    updateSyncHeader();
    applyFiltersAndRender();

    // Avisar a los otros módulos (Control RTO, etc.) que hay datos nuevos
    try {
      document.dispatchEvent(new CustomEvent('fleet:data', { detail: { isDemo: state.isDemo } }));
    } catch (e) { /* navegadores muy viejos */ }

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
      rawDocumentos: raw.documentos || {},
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
        relativeText: 'En trámite',
        rawText: str
      };
    }

    if (/^vencid[oa]s?$/i.test(str)) {
      return {
        status: 'VENCIDO',
        priority: 1,
        diffDays: -1,
        formattedDate: 'Vencido',
        relativeText: 'Vencido',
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

    // Evaluar exclusivamente los 44 ítems del Checklist Diario ("OK" vs "FALLA")
    // Regla estricta: "FALLA" -> ilumina su zona en ROJO en el boceto; "OK" -> sano (blanco).
    // El aceite/service preventivo por kilometraje va separado en la tarjeta de Service 15.000 km.
    var zonesCatalog = {};
    (CONFIG.MECHANICAL_ZONES || []).forEach(function (z) {
      zonesCatalog[z.id] = z;
    });

    var affectedZones = {};
    function registerZoneFalla(zoneId, itemLabel, extraDetail, isCriticalItem) {
      var zSpec = zonesCatalog[zoneId];
      if (!zSpec || !itemLabel) return;
      if (!affectedZones[zoneId]) {
        affectedZones[zoneId] = {
          zoneId: zoneId,
          name: zSpec.name,
          shortName: zSpec.shortName,
          critical: Boolean(zSpec.critical),
          details: []
        };
      }
      if (isCriticalItem) {
        affectedZones[zoneId].critical = true;
      }
      var line = extraDetail ? (itemLabel + ' — FALLA (' + extraDetail + ')') : (itemLabel + ' — FALLA');
      affectedZones[zoneId].details.push(line);
    }

    var checklistSpecs = CONFIG.CHECKLIST_ITEMS || [];
    var rawChecklist = m.checklist || m.rubros || {};
    var checklistEvaluated = [];
    var fallasCount = 0;
    var okCount = 0;
    var sinDatoCount = 0;
    var hasCriticalItemFalla = false;
    var firstFallaLabel = '';

    checklistSpecs.forEach(function (spec) {
      var rawVal = rawChecklist[spec.key];
      var parsed = parseChecklistCellStatus(rawVal);

      if (parsed.status === 'FALLA') {
        fallasCount++;
        if (!firstFallaLabel) firstFallaLabel = spec.label;
        if (spec.critical) hasCriticalItemFalla = true;
        registerZoneFalla(spec.zone, spec.label, parsed.detail, spec.critical);
      } else if (parsed.status === 'OK') {
        okCount++;
      } else {
        sinDatoCount++;
      }

      checklistEvaluated.push({
        key: spec.key,
        label: spec.label,
        col: spec.col,
        zone: spec.zone,
        status: parsed.status,
        detail: parsed.detail
      });
    });

    // Construir listado ordenado de zonas en ROJO
    var orderedZoneList = (CONFIG.MECHANICAL_ZONES || [])
      .map(function (z) { return affectedZones[z.id]; })
      .filter(Boolean);

    var activeZonesMap = {};
    orderedZoneList.forEach(function (zItem, idx) {
      zItem.index = idx + 1;
      activeZonesMap[zItem.zoneId] = zItem;
    });

    var brokenZoneIds = orderedZoneList.map(function (z) { return z.zoneId; });

    // Calcular progresión visual para el boceto aéreo de la tarjeta:
    // 0 FALLAs => Blanco impecable (sano); >= 1 FALLA => progresión Ámbar -> Naranja -> Rojo
    var fillPercent = 0;
    var severity = 'none';
    var cardBadgeLabel = 'Sano · OK';
    var cardMicroClass = 'micro-green';
    var modalStatusLabel = 'Sano · Todo OK';
    var modalPillClass = 'pill-status-green';

    if (fallasCount === 0) {
      fillPercent = 0;
      severity = 'none';
      if (okCount > 0) {
        cardBadgeLabel = 'OK (' + okCount + '/' + checklistSpecs.length + ')';
        cardMicroClass = 'micro-green';
        modalStatusLabel = 'Sano · ' + okCount + ' OK';
        modalPillClass = 'pill-status-green';
      } else {
        cardBadgeLabel = kmActual !== null ? formatKm(kmActual) + ' km · S/fallas' : 'Sin fallas';
        cardMicroClass = 'micro-gray';
        modalStatusLabel = 'Sin fallas cargadas';
        modalPillClass = 'pill-status-gray';
      }
    } else if (fallasCount === 1 && !hasCriticalItemFalla) {
      fillPercent = 36;
      severity = 'light';
      cardBadgeLabel = '1 falla: ' + shortenChecklistLabel(firstFallaLabel);
      cardMicroClass = 'micro-amber';
      modalStatusLabel = '1 ítem en FALLA';
      modalPillClass = 'pill-status-red';
    } else if (fallasCount === 2 && !hasCriticalItemFalla) {
      fillPercent = 64;
      severity = 'medium';
      cardBadgeLabel = '2 ítems en FALLA';
      cardMicroClass = 'micro-amber';
      modalStatusLabel = '2 ítems en FALLA';
      modalPillClass = 'pill-status-red';
    } else if (fallasCount <= 4) {
      fillPercent = 85;
      severity = 'high';
      cardBadgeLabel = fallasCount === 1
        ? 'FALLA: ' + shortenChecklistLabel(firstFallaLabel)
        : fallasCount + ' ítems en FALLA';
      cardMicroClass = 'micro-red';
      modalStatusLabel = fallasCount + (fallasCount === 1 ? ' ítem en FALLA' : ' ítems en FALLA');
      modalPillClass = 'pill-status-red';
    } else {
      fillPercent = 100;
      severity = 'critical';
      cardBadgeLabel = fallasCount + ' ítems en FALLA';
      cardMicroClass = 'micro-red';
      modalStatusLabel = fallasCount + ' ítems en FALLA';
      modalPillClass = 'pill-status-red';
    }

    if (isOutOfService && fallasCount > 0) {
      cardBadgeLabel = 'F.S. · ' + fallasCount + (fallasCount === 1 ? ' falla' : ' fallas');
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
      ultServiceFechaReg: '',
      serviceStatus: serviceStatus,
      serviceLabel: serviceLabel,
      servicePillClass: servicePillClass,
      serviceBarClass: serviceBarClass,
      serviceProgressPct: serviceProgressPct,
      checklistItems: checklistEvaluated,
      checklistCounts: {
        total: checklistSpecs.length,
        fallas: fallasCount,
        ok: okCount,
        sinDato: sinDatoCount
      },
      orderedZones: orderedZoneList,
      activeZonesMap: activeZonesMap,
      brokenZoneIds: brokenZoneIds,
      totalIssuesCount: fallasCount,
      fillPercent: fillPercent,
      severity: severity,
      hasAnyAlert: fallasCount > 0,
      isRedAlert: severity === 'high' || severity === 'critical',
      isAmberAlert: severity === 'light' || severity === 'medium',
      cardBadgeLabel: cardBadgeLabel,
      cardMicroClass: cardMicroClass,
      modalStatusLabel: modalStatusLabel,
      modalPillClass: modalPillClass,
      observacionesMec: m.observacionesMec || '',
      ultChecklistFecha: formatAnyDateString(m.ultChecklistFecha),
      ultChecklistChofer: m.ultChecklistChofer || '',
      ultChecklistResultado: m.ultChecklistResultado || '',
      ultChecklistComentarios: m.ultChecklistComentarios || '',
      searchKeywords: searchKeywords
    };
  }

  /**
   * Evalúa el valor de cada celda de los 44 ítems del checklist:
   * - "FALLA" (o "FALLA: detalle") -> status 'FALLA' (pinta en ROJO en el boceto)
   * - "OK" -> status 'OK' (sano)
   * - Vacío u otro valor -> status 'SIN_DATO' (no pinta en rojo)
   */
  function parseChecklistCellStatus(val) {
    if (val === null || val === undefined) {
      return { status: 'SIN_DATO', detail: '' };
    }
    var s = String(val).trim();
    if (!s) {
      return { status: 'SIN_DATO', detail: '' };
    }
    var fallaMatch = s.match(/^falla(?:\s*[:\-–]\s*(.+))?$/i);
    if (fallaMatch) {
      return { status: 'FALLA', detail: (fallaMatch[1] || '').trim() };
    }
    if (/^ok\b/i.test(s)) {
      return { status: 'OK', detail: '' };
    }
    return { status: 'SIN_DATO', detail: '' };
  }

  function shortenChecklistLabel(label) {
    var s = String(label || '');
    return s.length > 16 ? s.slice(0, 15) + '…' : s;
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
    var countFS = 0;

    basePool.forEach(function (u) {
      if (isUnitFueraServicio(u)) {
        countFS++;
        return;
      }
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
    dom.countBaseFS.textContent = String(countFS);
    dom.segBtnFueraServicio.hidden = countFS === 0 && f.base !== 'FUERA_SERVICIO';
    dom.fsTopbarCount.textContent = String(getFueraServicioList().length);
    var hiddenFsMatches = 0;

    // 1. Subconjunto filtrado por Base + Terceros + Buscador (para que los KPIs reflejen la base seleccionada)
    var kpiScopeUnits = state.units.filter(function (u) {
      var isFS = isUnitFueraServicio(u);
      if (f.base === 'FUERA_SERVICIO') {
        if (!isFS) return false;
        if (q && u.searchBlob.indexOf(q) === -1) return false;
        return true;
      }
      if (isFS) {
        // Fuera de servicio: no participa de la vista general ni de los KPIs
        if (q && u.searchBlob.indexOf(q) !== -1) hiddenFsMatches++;
        return false;
      }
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
      'Mostrando ' + state.filteredUnits.length + ' de ' + state.units.length + ' unidades' +
      (countFS > 0 && f.base !== 'FUERA_SERVICIO' ? ' · ' + countFS + ' fuera de servicio (no se muestran)' : '') +
      (hiddenFsMatches > 0 ? ' (' + hiddenFsMatches + ' coincide' + (hiddenFsMatches === 1 ? '' : 'n') + ' con la búsqueda)' : '');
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
    dom.kpiMecAlertasMeta.textContent = mecAlertas > 0
      ? (mecCriticas + ' en rojo · Checklist diario OK / FALLA')
      : 'Checklist de 44 ítems sin fallas';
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
      blanco: [],
      fueraServicio: []
    };

    units.forEach(function (u) {
      if (isUnitFueraServicio(u)) {
        groups.fueraServicio.push(u);
      } else if (u.esFleteBlanco && state.filters.base !== 'La Plata' && state.filters.base !== 'Moreno') {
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
      { key: 'blanco',  title: 'Fletes BLANCO · Unidades Adicionales', cssClass: 'base-blanco', list: groups.blanco },
      { key: 'fueraServicio', title: 'Fuera de servicio', cssClass: 'base-fs', list: groups.fueraServicio }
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
      '      <h2 class="base-section-title">' + escapeHtml(sec.title) + '</h2>',
      '      <span class="base-unit-count">' + sec.list.length + (sec.list.length === 1 ? ' móvil' : ' móviles') + '</span>',
      '    </div>',
      '    <div class="base-mini-stats">',
      (sec.key === 'fueraServicio' ? '<span class="mini-stat-pill">No se controla documentación</span>' : [
      (venc > 0 ? '<span class="mini-stat-pill text-red">' + venc + ' doc. vencida</span>' : ''),
      (prox > 0 ? '<span class="mini-stat-pill text-amber">' + prox + ' próx. vencer</span>' : ''),
      (mecRed > 0 ? '<span class="mini-stat-pill text-red">' + mecRed + ' alerta mec. roja</span>' : '<span class="mini-stat-pill text-green">Mecánica controlada</span>')
      ].join('')),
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

    var isFS = isUnitFueraServicio(unit);
    var outClass = (unit.doc.isOutOfService ? ' is-out-of-service' : '') + (isFS ? ' is-fs-manual' : '');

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
      (isFS ? '  <div class="card-fs-ribbon">Fuera de servicio</div>' : ''),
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
    var unitIsFS = isUnitFueraServicio(unit);
    dom.modalFueraServicioBadge.hidden = !(unit.doc.isOutOfService || unitIsFS);
    dom.modalToggleFsBtn.textContent = unitIsFS ? 'Volver a servicio' : 'Marcar fuera de servicio';
    dom.modalToggleFsBtn.classList.toggle('is-fs', unitIsFS);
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

    // 3. COLUMNA IZQUIERDA — Diagnóstico Visual Mecánico (44 Ítems OK / FALLA)
    dom.modalMechStatusBadge.textContent = unit.mec.modalStatusLabel;
    dom.modalMechStatusBadge.className = 'status-pill ' + unit.mec.modalPillClass;

    var mc = unit.mec.checklistCounts || { total: 44, fallas: 0, ok: 0, sinDato: 44 };
    if (dom.modalChecklistCountersStrip) {
      dom.modalChecklistCountersStrip.innerHTML = [
        '<span class="doc-counter-chip text-red">FALLA (en rojo): <strong>' + mc.fallas + '</strong></span>',
        '<span class="doc-counter-chip text-green">OK (sano): <strong>' + mc.ok + '</strong></span>',
        (mc.sinDato > 0 ? '<span class="doc-counter-chip" style="color:var(--muted)">Sin cargar: <strong>' + mc.sinDato + '</strong></span>' : ''),
        (unit.mec.ultChecklistFecha && unit.mec.ultChecklistFecha !== '—'
          ? '<span class="doc-counter-chip" style="color:var(--accent)">Últ. form: <strong>' + escapeHtml(unit.mec.ultChecklistFecha) + '</strong></span>'
          : '')
      ].join('');
    }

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

    // Lista explicativa de qué ítems están en FALLA por cada zona en ROJO
    var zones = unit.mec.orderedZones;
    dom.modalFaultCountLabel.textContent = zones.length === 0
      ? '0 zonas en rojo'
      : (zones.length === 1 ? '1 zona en rojo (' + mc.fallas + ' falla)' : zones.length + ' zonas en rojo (' + mc.fallas + ' fallas)');

    if (zones.length === 0) {
      dom.modalMechIssuesList.innerHTML =
        '<div class="mech-clean-card">' +
          '<span>✓</span>' +
          '<span>Boceto sano (sin alertas en rojo): ningún ítem del checklist de 44 puntos registra <strong>FALLA</strong>.</span>' +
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

    // Desplegable con los 44 ítems individuales (FALLA primero, luego OK, luego Sin cargar)
    if (dom.modalFullChecklistContainer) {
      var sortedChk = (unit.mec.checklistItems || []).slice().sort(function (a, b) {
        var rank = { FALLA: 1, OK: 2, SIN_DATO: 3 };
        return (rank[a.status] || 3) - (rank[b.status] || 3);
      });

      var chkRowsHtml = sortedChk.map(function (it) {
        var rowCls = it.status === 'FALLA' ? 'chk-row is-falla' : (it.status === 'OK' ? 'chk-row is-ok' : 'chk-row');
        var badgeCls = it.status === 'FALLA' ? 'chk-badge b-falla' : (it.status === 'OK' ? 'chk-badge b-ok' : 'chk-badge b-empty');
        var badgeTxt = it.status === 'FALLA' ? 'FALLA' : (it.status === 'OK' ? 'OK' : '—');
        return (
          '<div class="' + rowCls + '" title="Col. ' + escapeAttr(it.col) + ' · ' + escapeAttr(it.label) + '">' +
            '<span class="chk-name">' + escapeHtml(it.label) + '</span>' +
            '<span class="' + badgeCls + '">' + badgeTxt + '</span>' +
          '</div>'
        );
      }).join('');

      dom.modalFullChecklistContainer.innerHTML =
        '<details class="checklist-full-details">' +
          '<summary><span>Ver los ' + mc.total + ' ítems del checklist diario (OK / FALLA)</span><span>▾</span></summary>' +
          '<div class="checklist-items-grid">' + chkRowsHtml + '</div>' +
        '</details>';
    }

    bindModalSvgCrossHighlight();

    // 4. COLUMNA DERECHA — Estado Documental y 14 Habilitaciones (Formato Texto)
    dom.modalDocStatusBadge.textContent = unit.doc.badgeLabel;
    dom.modalDocStatusBadge.className = 'status-pill ' + unit.doc.pillClass;

    var c = unit.doc.counts;
    dom.modalDocCountersStrip.innerHTML = [
      '<span class="doc-counter-chip text-red">Vencidos: <strong>' + c.vencidos + '</strong></span>',
      '<span class="doc-counter-chip text-amber">Próx. ≤ ' + state.params.docAlertDays + 'd: <strong>' + c.proximos + '</strong></span>',
      (c.enTramite > 0 ? '<span class="doc-counter-chip" style="color:var(--accent)">En trámite: <strong>' + c.enTramite + '</strong></span>' : ''),
      '<span class="doc-counter-chip text-green">Al día: <strong>' + c.alDia + '</strong></span>',
      '<span class="doc-counter-chip" style="color:var(--muted)">Sin dato: <strong>' + c.sinDato + '</strong></span>'
    ].join('');

    dom.modalDocsList.innerHTML = unit.doc.items.map(renderDocRowHTML).join('\n');

    // Observaciones inferiores
    var obsLines = [];
    if (unit.observacionesDoc) {
      obsLines.push('<p class="obs-line"><strong>Documentación / General:</strong> ' + escapeHtml(unit.observacionesDoc) + '</p>');
    }
    if (unit.mec.ultChecklistFecha && unit.mec.ultChecklistFecha !== '—') {
      var chkMeta = [unit.mec.ultChecklistFecha];
      if (unit.mec.ultChecklistChofer) chkMeta.push(unit.mec.ultChecklistChofer);
      if (unit.mec.ultChecklistResultado) chkMeta.push(unit.mec.ultChecklistResultado);
      obsLines.push('<p class="obs-line"><strong>Último checklist conductor:</strong> ' + escapeHtml(chkMeta.join(' · ')) + '</p>');
    }
    if (unit.mec.ultChecklistComentarios) {
      obsLines.push('<p class="obs-line"><strong>Comentario del conductor:</strong> ' + escapeHtml(unit.mec.ultChecklistComentarios) + '</p>');
    } else if (unit.mec.observacionesMec) {
      obsLines.push('<p class="obs-line"><strong>Checklist / Taller:</strong> ' + escapeHtml(unit.mec.observacionesMec) + '</p>');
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
      '    <span class="doc-status-bar ' + barClass + '" style="' + (item.status === 'EN_TRAMITE' ? 'background:var(--accent)' : '') + '"></span>',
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

    // Lista manual de Fuera de Servicio
    dom.openFsModalBtn.addEventListener('click', openFsModal);
    dom.closeFsModalBtn.addEventListener('click', closeFsModal);
    dom.fsModalBackdrop.addEventListener('click', function (e) {
      if (e.target === dom.fsModalBackdrop) closeFsModal();
    });
    dom.fsAddBtn.addEventListener('click', addDominiosFromInput);
    dom.fsDominioInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        addDominiosFromInput();
      }
    });
    dom.fsDominioInput.addEventListener('paste', function () {
      setTimeout(function () {
        if (/[\s,;]/.test(dom.fsDominioInput.value.trim())) addDominiosFromInput();
      }, 0);
    });
    dom.fsList.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-fs-remove]');
      if (!btn) return;
      var key = btn.getAttribute('data-fs-remove');
      var map = cloneMap(state.fueraServicio);
      delete map[key];
      persistFueraServicio(map, key + ' volvió a la vista general.');
    });
    dom.modalToggleFsBtn.addEventListener('click', function () {
      if (!state.selectedDominioKey) return;
      var key = state.selectedDominioKey;
      var map = cloneMap(state.fueraServicio);
      var msg;
      if (map[key]) {
        delete map[key];
        msg = key + ' volvió a la vista general.';
      } else {
        map[key] = true;
        msg = key + ' marcado fuera de servicio.';
      }
      persistFueraServicio(map, msg);
      var u = findUnitByKey(key);
      if (u) renderTruckModal(u);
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

      if (!dom.fsModalBackdrop.hidden) {
        if (e.key === 'Escape') closeFsModal();
        return;
      }

      // Los atajos del buscador del panel solo aplican en la vista Panel
      var currentView = document.body.getAttribute('data-view');
      if (currentView && currentView !== 'panel') return;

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

  /* ========================================================================
     LISTA MANUAL DE CAMIONES FUERA DE SERVICIO
     - Se guarda en la planilla (pestaña "Fuera de Servicio") vía doPost del Web App.
     - Copia local en localStorage (respaldo y Modo Demo).
     ======================================================================== */

  function isUnitFueraServicio(unit) {
    return Boolean(unit && state.fueraServicio[unit.dominioKey]);
  }

  function listToKeyMap(list) {
    var map = {};
    (Array.isArray(list) ? list : []).forEach(function (d) {
      var k = normalizeDominioKey(d);
      if (k) map[k] = true;
    });
    return map;
  }

  function cloneMap(map) {
    var out = {};
    Object.keys(map || {}).forEach(function (k) { out[k] = map[k]; });
    return out;
  }

  function getFueraServicioList() {
    return Object.keys(state.fueraServicio).sort();
  }

  function openFsModal() {
    dom.fsFeedback.hidden = true;
    dom.fsDominioInput.value = '';
    renderFsList();
    dom.fsModalBackdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(function () { dom.fsDominioInput.focus(); }, 50);
  }

  function closeFsModal() {
    dom.fsModalBackdrop.hidden = true;
    if (dom.truckModalBackdrop.hidden && dom.settingsModalBackdrop.hidden) {
      document.body.style.overflow = '';
    }
  }

  function renderFsList() {
    var list = getFueraServicioList();
    var url = getConfiguredScriptUrl();
    dom.fsSourceHelp.innerHTML = (url && !state.isDemo)
      ? 'La lista se guarda en la planilla Maestro (pestaña <strong>Fuera de Servicio</strong>) y la ve todo el equipo.'
      : 'Modo Demo / sin conexión: la lista se guarda solo en este navegador.';

    if (!list.length) {
      dom.fsList.innerHTML = '<li class="fs-list-empty">No hay camiones cargados como fuera de servicio.</li>';
      return;
    }
    dom.fsList.innerHTML = list.map(function (key) {
      var u = findUnitByKey(key);
      var info = u
        ? escapeHtml([u.shortVehiculo || u.vehiculo, u.modelo, u.esFleteBlanco ? 'Fletes BLANCO' : (u.base || 'Sin base')].filter(Boolean).join(' · '))
        : 'No figura en Fichas Pólizas — revisá el dominio';
      return [
        '<li class="fs-item">',
        '  <span class="fs-item-plate">' + escapeHtml(u ? u.dominio : key) + '</span>',
        '  <span class="fs-item-info' + (u ? '' : ' is-unknown') + '">' + info + '</span>',
        '  <button type="button" class="fs-item-remove" data-fs-remove="' + escapeAttr(key) + '" title="Quitar de la lista">Quitar</button>',
        '</li>'
      ].join('');
    }).join('\n');
  }

  function addDominiosFromInput() {
    var raw = dom.fsDominioInput.value || '';
    // Reconoce patentes con o sin espacios (AA 714 WI / AAA 123); si no, separa por coma/renglón
    var plateMatches = raw.toUpperCase().match(/\b[A-Z]{2}\s?\d{3}\s?[A-Z]{2}\b|\b[A-Z]{3}\s?\d{3}\b/g);
    var tokens = (plateMatches && plateMatches.length ? plateMatches : raw.split(/[,;\n\t]+/))
      .map(normalizeDominioKey).filter(Boolean);
    if (!tokens.length) return;
    var map = cloneMap(state.fueraServicio);
    var added = [];
    var unknown = [];
    tokens.forEach(function (k) {
      if (!map[k]) {
        map[k] = true;
        added.push(k);
        if (!findUnitByKey(k)) unknown.push(k);
      }
    });
    dom.fsDominioInput.value = '';
    if (!added.length) {
      showFsFeedback('Ese dominio ya estaba en la lista.', true);
      return;
    }
    var msg = 'Agregado' + (added.length > 1 ? 's: ' : ': ') + added.join(', ') + '.';
    if (unknown.length) msg += ' Ojo: ' + unknown.join(', ') + ' no figura en la flota.';
    persistFueraServicio(map, msg, dom.fsAddBtn);
  }

  // btn: botón que muestra Guardando… / Guardado ✓ (opcional)
  function persistFueraServicio(newMap, okMessage, btn) {
    state.fueraServicio = newMap;
    var list = getFueraServicioList();
    localStorage.setItem(STORAGE_KEYS.FUERA_SERVICIO, JSON.stringify(list));
    applyFiltersAndRender();
    renderFsList();

    var url = getConfiguredScriptUrl();
    if (!url || state.isDemo) {
      showFsFeedback(okMessage + ' (guardado en este navegador)', true);
      if (btn) setBtnState(btn, 'saved');
      return;
    }

    state.fsSaving = true;
    if (btn) setBtnState(btn, 'loading');
    showFsFeedback('Guardando en la planilla...', true);
    window.PanelAcceso.fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'setFueraServicio', dominios: list })
    })
      .then(function (resp) { return resp.json(); })
      .then(function (data) {
        if (!data || data.ok === false) {
          throw new Error((data && data.error) || 'Respuesta inválida');
        }
        if (Array.isArray(data.fueraServicioManual)) {
          state.fueraServicio = listToKeyMap(data.fueraServicioManual);
          localStorage.setItem(STORAGE_KEYS.FUERA_SERVICIO, JSON.stringify(getFueraServicioList()));
          state.fueraServicioFromSheet = true;
        }
        showFsFeedback(okMessage + ' Guardado en la planilla.', true);
        if (btn) setBtnState(btn, 'saved');
      })
      .catch(function (err) {
        console.error('No se pudo guardar la lista Fuera de Servicio:', err);
        showFsFeedback('Se aplicó en este navegador, pero no se pudo guardar en la planilla (' + err.message + '). Revisá que el Apps Script esté actualizado.', false);
        if (btn) setBtnState(btn, '');
      })
      .finally(function () {
        state.fsSaving = false;
        applyFiltersAndRender();
        renderFsList();
      });
  }

  function showFsFeedback(msg, isOk) {
    dom.fsFeedback.hidden = false;
    dom.fsFeedback.textContent = msg;
    dom.fsFeedback.classList.toggle('is-ok', Boolean(isOk));
    dom.fsFeedback.classList.toggle('is-err', !isOk);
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
