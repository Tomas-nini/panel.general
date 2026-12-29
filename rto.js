/**
 * ============================================================================
 * MÓDULO: CONTROL DE RTO
 * Réplica dentro del sistema de la planilla "Control de VTV - Flota de Camiones":
 *  - Fecha de vencimiento  → Fichas Pólizas col. M (la misma del panel de documentación).
 *  - Días restantes / Estado → calculados (VENCIDO < 0 · CRÍTICO ≤ 15 · PRÓXIMO ≤ 30 · AL DÍA · SIN FECHA).
 *  - MSJ enviado, Estado mecánico, Enviado taller, Enviado RTO, Observaciones → pestaña "Control RTO".
 *  - Estado mecánico automático → último checklist de los choferes (mismo dato del panel).
 * Depende de window.FleetApp (expuesto por app.js).
 * ============================================================================
 */
(function () {
  'use strict';

  var CRITICO_DIAS = 15;
  var PROXIMO_DIAS = 30;
  var DEMO_STORAGE_KEY = 'atego_rto_tracking_demo_v1';

  var STATUS_META = {
    VENCIDO:   { label: 'Vencida',   cls: 'rto-st-red',   order: 0 },
    CRITICO:   { label: 'Crítica',   cls: 'rto-st-orange', order: 1 },
    PROXIMO:   { label: 'Próxima',   cls: 'rto-st-amber', order: 2 },
    AL_DIA:    { label: 'Al día',    cls: 'rto-st-green', order: 3 },
    SIN_FECHA: { label: 'Sin fecha', cls: 'rto-st-gray',  order: 4 }
  };

  var st = {
    rows: [],
    filter: { status: 'ALL', special: '', base: 'ALL', q: '', includeFs: false },
    localTracking: {},   // ediciones recientes aún no reflejadas por el servidor
    dateOverrides: {},   // fechas recién guardadas (hasta que vuelva el refresh)
    current: null,       // fila abierta en el modal
    modal: { action: 'renovar' }
  };
  var dom = {};
  var App, U;

  document.addEventListener('DOMContentLoaded', function () {
    App = window.FleetApp;
    if (!App) return;
    U = App.utils;
    cacheDom();
    bindEvents();
    if (App.getUnits().length) rebuild();
  });

  document.addEventListener('fleet:data', function () {
    if (!App) return;
    // Descartar overrides de fecha que el servidor ya refleja
    Object.keys(st.dateOverrides).forEach(function (k) {
      var u = App.findUnit(k);
      if (u && String((u.rawDocumentos || {}).rto || '') === st.dateOverrides[k]) delete st.dateOverrides[k];
    });
    // Descartar ediciones de seguimiento que el servidor ya tiene
    var serverTracking = getServerTracking();
    Object.keys(st.localTracking).forEach(function (k) {
      if (serverTracking[k] && sameTracking(serverTracking[k], st.localTracking[k])) delete st.localTracking[k];
    });
    rebuild();
    if (st.current && !dom.modalBackdrop.hidden) {
      var fresh = findRow(st.current.key);
      if (fresh) { st.current = fresh; renderModalHeader(fresh); }
    }
  });

  function cacheDom() {
    var $ = function (id) { return document.getElementById(id); };
    dom.kpis = Array.prototype.slice.call(document.querySelectorAll('[data-rto-kpi]'));
    dom.kpiTotal = $('rtoKpiTotal');
    dom.kpiTotalMeta = $('rtoKpiTotalMeta');
    dom.kpiVencido = $('rtoKpiVencido');
    dom.kpiCritico = $('rtoKpiCritico');
    dom.kpiProximo = $('rtoKpiProximo');
    dom.kpiFallas = $('rtoKpiFallas');
    dom.kpiGestion = $('rtoKpiGestion');
    dom.statusSeg = $('rtoStatusSeg');
    dom.cnt = {
      ALL: $('rtoCntAll'), VENCIDO: $('rtoCntVencido'), CRITICO: $('rtoCntCritico'),
      PROXIMO: $('rtoCntProximo'), AL_DIA: $('rtoCntAlDia'), SIN_FECHA: $('rtoCntSinFecha')
    };
    dom.baseSelect = $('rtoBaseSelect');
    dom.search = $('rtoSearch');
    dom.includeFs = $('rtoIncludeFs');
    dom.banner = $('rtoBanner');
    dom.tbody = $('rtoTableBody');
    dom.foot = $('rtoFootLabel');
    dom.navBadge = $('sideNavRtoBadge');

    dom.modalBackdrop = $('rtoModalBackdrop');
    dom.modalClose = $('rtoModalClose');
    dom.mPlate = $('rtoModalPlate');
    dom.mVeh = $('rtoModalVeh');
    dom.mSub = $('rtoModalSub');
    dom.mStatus = $('rtoModalStatus');
    dom.mDue = $('rtoModalDue');
    dom.mDays = $('rtoModalDays');
    dom.mActionSeg = $('rtoActionSeg');
    dom.mNewDate = $('rtoNewDate');
    dom.mSaveDate = $('rtoSaveDateBtn');
    dom.mRenewHelp = $('rtoRenewHelp');
    dom.mUpdated = $('rtoModalUpdated');
    dom.mTaller = $('rtoTallerName');
    dom.mObs = $('rtoObs');
    dom.mChecklist = $('rtoModalChecklist');
    dom.mFeedback = $('rtoModalFeedback');
    dom.mOpenTruck = $('rtoOpenTruckBtn');
    dom.mSaveTracking = $('rtoSaveTrackingBtn');
    dom.mFieldSegs = Array.prototype.slice.call(document.querySelectorAll('[data-rto-field]'));
  }

  function bindEvents() {
    dom.kpis.forEach(function (card) {
      card.addEventListener('click', function () {
        var k = card.getAttribute('data-rto-kpi');
        if (k === 'FALLAS' || k === 'GESTION') {
          st.filter.special = st.filter.special === k ? '' : k;
          st.filter.status = 'ALL';
        } else {
          st.filter.special = '';
          st.filter.status = (st.filter.status === k && k !== 'ALL') ? 'ALL' : k;
        }
        render();
      });
    });

    dom.statusSeg.addEventListener('click', function (e) {
      var b = e.target.closest('.seg-btn');
      if (!b) return;
      st.filter.status = b.getAttribute('data-rto-status');
      st.filter.special = '';
      render();
    });

    dom.baseSelect.addEventListener('change', function () { st.filter.base = dom.baseSelect.value; render(); });
    dom.search.addEventListener('input', function () { st.filter.q = dom.search.value.trim().toLowerCase(); render(); });
    dom.includeFs.addEventListener('change', function () { st.filter.includeFs = dom.includeFs.checked; rebuild(); });

    // Clicks en la tabla: chips rápidos o abrir el detalle
    dom.tbody.addEventListener('click', function (e) {
      var tr = e.target.closest('tr[data-key]');
      if (!tr) return;
      var key = tr.getAttribute('data-key');
      var quick = e.target.closest('[data-quick]');
      if (quick) {
        e.stopPropagation();
        var field = quick.getAttribute('data-quick');
        var row = findRow(key);
        if (!row) return;
        if (field === 'enviadoTaller') { openModal(key); return; }
        var cur = row.tracking[field] === 'Sí' ? 'Sí' : 'No';
        var patch = {};
        patch[field] = cur === 'Sí' ? 'No' : 'Sí';
        saveTracking(key, patch, null);
        return;
      }
      openModal(key);
    });
    dom.tbody.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var tr = e.target.closest('tr[data-key]');
      if (tr && !e.target.closest('[data-quick]')) openModal(tr.getAttribute('data-key'));
    });

    // Modal
    dom.modalClose.addEventListener('click', closeModal);
    dom.modalBackdrop.addEventListener('click', function (e) { if (e.target === dom.modalBackdrop) closeModal(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !dom.modalBackdrop.hidden) closeModal();
    });

    dom.mActionSeg.addEventListener('click', function (e) {
      var b = e.target.closest('.seg-btn');
      if (!b) return;
      setModalAction(b.getAttribute('data-rto-action'));
    });

    dom.mFieldSegs.forEach(function (seg) {
      seg.addEventListener('click', function (e) {
        var b = e.target.closest('.seg-btn');
        if (!b) return;
        setSegValue(seg, b.getAttribute('data-val'));
        if (seg.getAttribute('data-rto-field') === 'tallerToggle') {
          dom.mTaller.disabled = b.getAttribute('data-val') !== 'Sí';
          if (!dom.mTaller.disabled) dom.mTaller.focus();
        }
      });
    });

    dom.mSaveTracking.addEventListener('click', function () {
      if (!st.current) return;
      var key = st.current.key;
      var tallerOn = getSegValue('tallerToggle') === 'Sí';
      var patch = {
        msjEnviado: getSegValue('msjEnviado') || 'No',
        enviadoRto: getSegValue('enviadoRto') || 'No',
        estadoMecanico: getSegValue('estadoMecanico') || '',
        enviadoTaller: tallerOn ? (dom.mTaller.value.trim() || 'Sí') : 'No',
        observaciones: dom.mObs.value.trim()
      };
      saveTracking(key, patch, function (ok) {
        // Se deja ver Guardado ✓ antes de cerrar
        if (ok) setTimeout(function () { if (st.current && st.current.key === key) closeModal(); }, 700);
      });
    });

    dom.mSaveDate.addEventListener('click', saveDate);

    dom.mOpenTruck.addEventListener('click', function () {
      if (!st.current) return;
      var key = st.current.key;
      closeModal();
      App.openTruck(key);
    });
  }

  /* ------------------------------------------------------------------------
     DATOS
     ------------------------------------------------------------------------ */

  function getServerTracking() {
    var p = App.getPayload() || {};
    if (App.isDemo()) {
      try { return JSON.parse(localStorage.getItem(DEMO_STORAGE_KEY) || '{}') || {}; } catch (e) { return {}; }
    }
    return (p.rtoTracking && typeof p.rtoTracking === 'object') ? p.rtoTracking : {};
  }

  function sameTracking(a, b) {
    return ['msjEnviado', 'estadoMecanico', 'enviadoTaller', 'enviadoRto', 'observaciones'].every(function (k) {
      return b[k] === undefined || String(a[k] || '') === String(b[k] || '');
    });
  }

  function rebuild() {
    var units = App.getUnits() || [];
    var server = getServerTracking();
    var today = U.today();
    st.rows = [];

    units.forEach(function (u) {
      var isFs = App.isFueraServicio(u.dominioKey);
      var rawDate = st.dateOverrides[u.dominioKey] || String((u.rawDocumentos || {}).rto || '').trim();
      var due = U.parseDate(rawDate);
      var days = due ? Math.round((due.getTime() - today.getTime()) / 86400000) : null;
      var status = due === null ? 'SIN_FECHA'
        : days < 0 ? 'VENCIDO'
        : days <= CRITICO_DIAS ? 'CRITICO'
        : days <= PROXIMO_DIAS ? 'PROXIMO' : 'AL_DIA';

      var tr = {};
      var base = server[u.dominioKey] || {};
      var local = st.localTracking[u.dominioKey] || {};
      ['msjEnviado', 'estadoMecanico', 'enviadoTaller', 'enviadoRto', 'observaciones', 'updatedAt'].forEach(function (k) {
        tr[k] = local[k] !== undefined ? local[k] : (base[k] !== undefined ? base[k] : '');
      });
      if (!tr.msjEnviado) tr.msjEnviado = 'No';
      if (!tr.enviadoTaller) tr.enviadoTaller = 'No';
      if (!tr.enviadoRto) tr.enviadoRto = 'No';

      var mec = u.mec || {};
      var cc = mec.checklistCounts || {};
      var hasChecklist = Boolean((u.rawMecanica || {}).ultChecklistFecha) || (cc.ok || 0) + (cc.fallas || 0) > 0;
      var enTaller = tr.enviadoTaller && tr.enviadoTaller !== 'No';

      st.rows.push({
        unit: u,
        key: u.dominioKey,
        dominio: u.dominio,
        base: u.esFleteBlanco ? 'FLETES_BLANCO' : u.base,
        baseLabel: u.esFleteBlanco ? 'BLANCO' : (u.base === 'La Plata' ? 'LP' : (u.base === 'Moreno' ? 'MOR' : 'S/B')),
        rawDate: rawDate,
        due: due,
        days: days,
        status: status,
        tracking: tr,
        fallas: mec.totalIssuesCount || 0,
        hasChecklist: hasChecklist,
        checklistFecha: mec.ultChecklistFecha && mec.ultChecklistFecha !== '—' ? mec.ultChecklistFecha : '',
        hasFallas: (mec.totalIssuesCount || 0) > 0 || tr.estadoMecanico === 'Fallas',
        enTaller: enTaller,
        enGestion: enTaller || tr.enviadoRto === 'Sí',
        isFs: isFs,
        blob: [u.dominio, u.dominioKey, u.base, u.esFleteBlanco ? 'blanco' : '', tr.observaciones, tr.enviadoTaller, u.vehiculo].join(' ').toLowerCase()
      });
    });

    st.rows.sort(function (a, b) {
      var oa = a.days === null ? Infinity : a.days;
      var ob = b.days === null ? Infinity : b.days;
      if (oa !== ob) return oa - ob;
      return a.dominio < b.dominio ? -1 : 1;
    });

    render();
  }

  function findRow(key) {
    for (var i = 0; i < st.rows.length; i++) if (st.rows[i].key === key) return st.rows[i];
    return null;
  }

  /* ------------------------------------------------------------------------
     RENDER
     ------------------------------------------------------------------------ */

  function render() {
    var f = st.filter;
    var pool = st.rows.filter(function (r) {
      if (r.isFs && !f.includeFs) return false;
      if (f.base !== 'ALL' && r.base !== f.base) return false;
      if (f.q && r.blob.indexOf(f.q) === -1) return false;
      return true;
    });

    var counts = { ALL: pool.length, VENCIDO: 0, CRITICO: 0, PROXIMO: 0, AL_DIA: 0, SIN_FECHA: 0 };
    var fallas = 0, gestion = 0;
    pool.forEach(function (r) {
      counts[r.status]++;
      if (r.hasFallas) fallas++;
      if (r.enGestion) gestion++;
    });

    var list = pool.filter(function (r) {
      if (f.status !== 'ALL' && r.status !== f.status) return false;
      if (f.special === 'FALLAS' && !r.hasFallas) return false;
      if (f.special === 'GESTION' && !r.enGestion) return false;
      return true;
    });

    // KPIs
    dom.kpiTotal.textContent = String(pool.length);
    var fsCount = st.rows.filter(function (r) { return r.isFs; }).length;
    dom.kpiTotalMeta.textContent = counts.AL_DIA + ' al día · ' + counts.SIN_FECHA + ' sin fecha' +
      (fsCount && !f.includeFs ? ' · ' + fsCount + ' F/S excluidos' : '');
    dom.kpiVencido.textContent = String(counts.VENCIDO);
    dom.kpiCritico.textContent = String(counts.CRITICO);
    dom.kpiProximo.textContent = String(counts.PROXIMO);
    dom.kpiFallas.textContent = String(fallas);
    dom.kpiGestion.textContent = String(gestion);
    var activeKpi = f.special || f.status;
    dom.kpis.forEach(function (c) { c.classList.toggle('is-active', c.getAttribute('data-rto-kpi') === activeKpi); });

    Object.keys(dom.cnt).forEach(function (k) { dom.cnt[k].textContent = String(counts[k]); });
    Array.prototype.forEach.call(dom.statusSeg.querySelectorAll('.seg-btn'), function (b) {
      b.classList.toggle('is-active', !f.special && b.getAttribute('data-rto-status') === f.status);
    });

    // Badge del menú lateral (vencidas + críticas, sin F/S)
    var urgent = st.rows.filter(function (r) { return !r.isFs && (r.status === 'VENCIDO' || r.status === 'CRITICO'); }).length;
    if (dom.navBadge) {
      dom.navBadge.hidden = urgent === 0;
      dom.navBadge.textContent = String(urgent);
    }

    // Tabla
    if (!list.length) {
      dom.tbody.innerHTML = '<tr class="rto-empty"><td colspan="9">No hay camiones con estos filtros.</td></tr>';
    } else {
      dom.tbody.innerHTML = list.map(rowHtml).join('');
    }
    dom.foot.textContent = 'Mostrando ' + list.length + ' de ' + pool.length + ' camiones' +
      (App.isDemo() ? ' · Modo Demo (los cambios quedan solo en este navegador)' : '');
  }

  function rowHtml(r) {
    var meta = STATUS_META[r.status];
    var t = r.tracking;
    var daysTxt = r.days === null ? '—' : String(r.days);
    var daysCls = r.days === null ? '' : (r.days < 0 ? ' is-neg' : (r.days <= CRITICO_DIAS ? ' is-crit' : (r.days <= PROXIMO_DIAS ? ' is-warn' : '')));

    var mecHtml;
    if (r.fallas > 0) mecHtml = '<span class="rto-mec rto-mec-bad">' + r.fallas + (r.fallas === 1 ? ' falla' : ' fallas') + '</span>';
    else if (r.hasChecklist) mecHtml = '<span class="rto-mec rto-mec-ok">Checklist OK</span>';
    else mecHtml = '<span class="rto-mec rto-mec-none">Sin checklist</span>';
    if (t.estadoMecanico) {
      mecHtml += '<span class="rto-mec-manual" title="Relevamiento manual">Relev.: ' + U.escapeHtml(t.estadoMecanico) + '</span>';
    }

    var tallerOn = r.enTaller;
    var tallerTxt = tallerOn ? (t.enviadoTaller === 'Sí' ? 'Sí' : t.enviadoTaller) : 'No';

    return [
      '<tr data-key="' + U.escapeAttr(r.key) + '" tabindex="0" class="' + (r.isFs ? 'is-fs' : '') + '">',
      '<td><span class="plate-badge">' + U.escapeHtml(r.dominio) + '</span><span class="rto-base">' + U.escapeHtml(r.baseLabel) + '</span>' +
        (r.isFs ? '<span class="rto-fs-tag">F/S</span>' : '') + '</td>',
      '<td class="rto-date">' + (r.due ? U.formatDate(r.due) : '<span class="muted">—</span>') + '</td>',
      '<td class="num rto-days' + daysCls + '">' + daysTxt + '</td>',
      '<td><span class="rto-status-chip ' + meta.cls + '">' + meta.label + '</span></td>',
      '<td><div class="rto-mec-cell">' + mecHtml + '</div></td>',
      '<td class="center"><button type="button" class="rto-yn ' + (t.msjEnviado === 'Sí' ? 'is-yes' : '') + '" data-quick="msjEnviado" title="Mensaje enviado (click para cambiar)">' + (t.msjEnviado === 'Sí' ? 'Sí' : 'No') + '</button></td>',
      '<td class="center"><button type="button" class="rto-yn rto-yn-wide ' + (tallerOn ? 'is-yes' : '') + '" data-quick="enviadoTaller" title="Enviado a taller">' + U.escapeHtml(tallerTxt) + '</button></td>',
      '<td class="center"><button type="button" class="rto-yn ' + (t.enviadoRto === 'Sí' ? 'is-yes' : '') + '" data-quick="enviadoRto" title="Enviado a RTO (click para cambiar)">' + (t.enviadoRto === 'Sí' ? 'Sí' : 'No') + '</button></td>',
      '<td class="rto-obs" title="' + U.escapeAttr(t.observaciones || '') + '">' + (t.observaciones ? U.escapeHtml(t.observaciones) : '<span class="muted">—</span>') + '</td>',
      '</tr>'
    ].join('');
  }

  /* ------------------------------------------------------------------------
     MODAL
     ------------------------------------------------------------------------ */

  function openModal(key) {
    var r = findRow(key);
    if (!r) return;
    st.current = r;
    dom.mFeedback.hidden = true;
    [dom.mSaveDate, dom.mSaveTracking].forEach(function (b) {
      if (b.classList.contains('is-saved')) U.setBtnState(b, '');
    });
    renderModalHeader(r);

    var t = r.tracking;
    setSegValue(segByField('msjEnviado'), t.msjEnviado === 'Sí' ? 'Sí' : 'No');
    setSegValue(segByField('enviadoRto'), t.enviadoRto === 'Sí' ? 'Sí' : 'No');
    setSegValue(segByField('estadoMecanico'), t.estadoMecanico === 'Óptimo' || t.estadoMecanico === 'Fallas' ? t.estadoMecanico : '');
    setSegValue(segByField('tallerToggle'), r.enTaller ? 'Sí' : 'No');
    dom.mTaller.value = r.enTaller && t.enviadoTaller !== 'Sí' ? t.enviadoTaller : '';
    dom.mTaller.disabled = !r.enTaller;
    dom.mObs.value = t.observaciones || '';
    dom.mUpdated.textContent = t.updatedAt ? 'Actualizado ' + t.updatedAt : '';

    var chk;
    if (r.fallas > 0) chk = 'Checklist de choferes: ' + r.fallas + (r.fallas === 1 ? ' falla' : ' fallas') + (r.checklistFecha ? ' (últ. ' + r.checklistFecha + ')' : '') + '.';
    else if (r.hasChecklist) chk = 'Checklist de choferes sin fallas' + (r.checklistFecha ? ' (últ. ' + r.checklistFecha + ')' : '') + '.';
    else chk = 'Este camión no tiene checklist cargado por los choferes.';
    dom.mChecklist.textContent = chk;

    setModalAction('renovar');
    dom.modalBackdrop.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function renderModalHeader(r) {
    var u = r.unit;
    var meta = STATUS_META[r.status];
    dom.mPlate.textContent = r.dominio;
    dom.mVeh.textContent = u.shortVehiculo ? (u.shortVehiculo + ' · ' + u.modelo) : u.vehiculo;
    dom.mSub.textContent = [u.esFleteBlanco ? 'Fletes BLANCO' : (u.base || 'Sin base'), 'Fila ' + u.rowNumber + ' de Fichas Pólizas', r.isFs ? 'Fuera de servicio' : ''].filter(Boolean).join(' · ');
    dom.mStatus.className = 'rto-status-chip ' + meta.cls;
    dom.mStatus.textContent = meta.label;
    dom.mDue.textContent = r.due ? U.formatDate(r.due) : 'Sin fecha cargada';
    if (r.days === null) dom.mDays.textContent = '';
    else if (r.days < 0) dom.mDays.textContent = 'vencida hace ' + Math.abs(r.days) + (Math.abs(r.days) === 1 ? ' día' : ' días');
    else if (r.days === 0) dom.mDays.textContent = 'vence hoy';
    else dom.mDays.textContent = 'faltan ' + r.days + (r.days === 1 ? ' día' : ' días');
  }

  function closeModal() {
    dom.modalBackdrop.hidden = true;
    st.current = null;
    var truckOpen = document.getElementById('truckModalBackdrop');
    if (!truckOpen || truckOpen.hidden) document.body.style.overflow = '';
  }

  function setModalAction(action) {
    st.modal.action = action;
    Array.prototype.forEach.call(dom.mActionSeg.querySelectorAll('.seg-btn'), function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-rto-action') === action);
    });
    var r = st.current;
    if (action === 'renovar') {
      var base = U.today();
      var next = new Date(base.getFullYear() + 1, base.getMonth(), base.getDate());
      dom.mNewDate.value = toIso(next);
      dom.mRenewHelp.textContent = 'Poné la nueva fecha de vencimiento (por defecto, dentro de 1 año). Se guarda en Fichas Pólizas y el seguimiento vuelve a "No".';
      dom.mSaveDate.textContent = 'Registrar RTO aprobada';
    } else {
      dom.mNewDate.value = r && r.due ? toIso(r.due) : '';
      dom.mRenewHelp.textContent = 'Corrige la fecha cargada en Fichas Pólizas sin tocar el seguimiento.';
      dom.mSaveDate.textContent = 'Guardar corrección';
    }
  }

  function segByField(field) {
    for (var i = 0; i < dom.mFieldSegs.length; i++) {
      if (dom.mFieldSegs[i].getAttribute('data-rto-field') === field) return dom.mFieldSegs[i];
    }
    return null;
  }
  function setSegValue(seg, val) {
    if (!seg) return;
    Array.prototype.forEach.call(seg.querySelectorAll('.seg-btn'), function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-val') === val);
    });
  }
  function getSegValue(field) {
    var seg = segByField(field);
    var act = seg && seg.querySelector('.seg-btn.is-active');
    return act ? act.getAttribute('data-val') : null;
  }

  /* ------------------------------------------------------------------------
     GUARDADO
     ------------------------------------------------------------------------ */

  function saveTracking(key, patch, done) {
    var prevLocal = st.localTracking[key];
    st.localTracking[key] = Object.assign({}, prevLocal || {}, patch);
    rebuild();

    if (App.isDemo()) {
      var demo = getServerTracking();
      demo[key] = Object.assign({}, demo[key] || {}, patch, { updatedAt: new Date().toLocaleString('es-AR') });
      try { localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(demo)); } catch (e) { /* noop */ }
      showBanner('Guardado en este navegador (Modo Demo).', true);
      if (done) U.setBtnState(dom.mSaveTracking, 'saved');
      if (done) done(true);
      return;
    }

    var btn = done ? dom.mSaveTracking : null; // el Sí/No rápido de la tabla no usa el botón
    var saved = false;
    setBusy(true, btn);
    App.postAction({ action: 'setRtoTracking', dominio: key, fields: patch })
      .then(function (data) {
        if (data.tracking) {
          st.localTracking[key] = data.tracking;
          var p = App.getPayload();
          if (p) {
            p.rtoTracking = p.rtoTracking || {};
            p.rtoTracking[key] = data.tracking;
          }
        }
        rebuild();
        showBanner(key + ': seguimiento guardado en la planilla.', true);
        saved = true;
        if (done) done(true);
      })
      .catch(function (err) {
        if (prevLocal === undefined) delete st.localTracking[key]; else st.localTracking[key] = prevLocal;
        rebuild();
        var msg = 'No se pudo guardar (' + err.message + ').';
        showBanner(msg, false);
        showModalFeedback(msg, false);
        if (done) done(false);
      })
      .finally(function () {
        setBusy(false, btn);
        if (btn && saved) U.setBtnState(btn, 'saved');
      });
  }

  function saveDate() {
    var r = st.current;
    if (!r) return;
    var iso = dom.mNewDate.value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
      showModalFeedback('Elegí una fecha válida.', false);
      return;
    }
    var isRenew = st.modal.action === 'renovar';
    var key = r.key;

    if (App.isDemo()) {
      st.dateOverrides[key] = iso;
      if (isRenew) {
        saveTracking(key, { msjEnviado: 'No', enviadoTaller: 'No', enviadoRto: 'No' }, null);
      } else {
        rebuild();
      }
      showModalFeedback('Modo Demo: fecha aplicada solo en este navegador.', true);
      U.setBtnState(dom.mSaveDate, 'saved');
      var fr = findRow(key);
      if (fr) { st.current = fr; renderModalHeader(fr); }
      return;
    }

    var saved = false;
    setBusy(true, dom.mSaveDate);
    showModalFeedback('Guardando en Fichas Pólizas...', true);
    App.postAction({
      action: 'registerRto',
      dominio: key,
      nuevaFecha: iso,
      accion: isRenew ? 'RTO aprobada / renovada' : 'Corrección de fecha',
      resetSeguimiento: isRenew
    })
      .then(function (data) {
        st.dateOverrides[key] = data.rto || iso;
        if (data.tracking) {
          st.localTracking[key] = data.tracking;
          var p = App.getPayload();
          if (p) { p.rtoTracking = p.rtoTracking || {}; p.rtoTracking[key] = data.tracking; }
        }
        rebuild();
        var fresh = findRow(key);
        if (fresh) {
          st.current = fresh;
          renderModalHeader(fresh);
          setSegValue(segByField('msjEnviado'), fresh.tracking.msjEnviado === 'Sí' ? 'Sí' : 'No');
          setSegValue(segByField('enviadoRto'), fresh.tracking.enviadoRto === 'Sí' ? 'Sí' : 'No');
          setSegValue(segByField('tallerToggle'), fresh.enTaller ? 'Sí' : 'No');
          dom.mTaller.disabled = !fresh.enTaller;
        }
        showModalFeedback('Listo: RTO de ' + key + ' vence el ' + (data.rtoDisplay || iso) + ' (antes: ' + (data.anterior || 'sin fecha') + '). Quedó en Fichas Pólizas e Historial RTO.', true);
        saved = true;
        App.reload(); // recalcula también el estado documental del panel
      })
      .catch(function (err) {
        showModalFeedback('No se pudo guardar la fecha (' + err.message + ').', false);
      })
      .finally(function () {
        setBusy(false, dom.mSaveDate);
        if (saved) U.setBtnState(dom.mSaveDate, 'saved');
      });
  }

  function setBusy(busy, btn) {
    dom.mSaveDate.disabled = busy;
    dom.mSaveTracking.disabled = busy;
    if (btn) U.setBtnState(btn, busy ? 'loading' : '');
  }

  function showBanner(msg, ok) {
    dom.banner.hidden = false;
    dom.banner.textContent = msg;
    dom.banner.classList.toggle('is-ok', ok);
    dom.banner.classList.toggle('is-err', !ok);
    clearTimeout(showBanner._t);
    showBanner._t = setTimeout(function () { dom.banner.hidden = true; }, ok ? 3500 : 9000);
  }

  function showModalFeedback(msg, ok) {
    dom.mFeedback.hidden = false;
    dom.mFeedback.textContent = msg;
    dom.mFeedback.classList.toggle('is-ok', ok);
    dom.mFeedback.classList.toggle('is-err', !ok);
  }

  function toIso(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
})();
