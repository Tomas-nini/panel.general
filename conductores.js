/**
 * ============================================================================
 * MÓDULO: CONDUCTORES Y ACOMPAÑANTES
 * - Fuente: pestaña "Conductores y Acompañantes" del Sheet Maestro (Conductores.gs).
 * - Búsqueda instantánea por nombre, apellido, DNI, CUIL, legajo, teléfono o domicilio.
 * - Ficha de cada persona con edición directa en la planilla (doPost module:'conductores').
 * - "Docs. Vencidos" y "Estado Documentación" son fórmulas del Sheet: solo lectura.
 * Depende de window.FleetApp (expuesto por app.js).
 * ============================================================================
 */
(function () {
  'use strict';

  var DEMO_STORAGE_KEY = 'atego_conductores_demo_v1';
  var REFRESH_MS = 5 * 60 * 1000;

  var STATUS_META = {
    VENCIDO:  { label: 'Vencido',          cls: 'rto-st-red',   order: 0 },
    NO_APTO:  { label: 'No apto',          cls: 'cd-st-dark',   order: 1 },
    PROXIMO:  { label: 'Próximo a vencer', cls: 'rto-st-amber', order: 2 },
    AL_DIA:   { label: 'Al día',           cls: 'rto-st-green', order: 3 },
    SIN_DATOS:{ label: 'Sin datos',        cls: 'rto-st-gray',  order: 4 }
  };

  // Campos de la ficha (orden de edición). type: text | number | date | select | list
  var FIELDS = [
    { key: 'apellido',  label: 'Apellido', type: 'text', required: true, group: 'id' },
    { key: 'nombre',    label: 'Nombre', type: 'text', required: true, group: 'id' },
    { key: 'rol',       label: 'Rol', type: 'select', options: ['Conductor', 'Acompañante'], group: 'id' },
    { key: 'ubicacion', label: 'Ubicación', type: 'select', options: ['La Plata', 'Moreno'], group: 'id' },
    { key: 'dni',       label: 'DNI', type: 'number', group: 'id', mono: true },
    { key: 'cuil',      label: 'CUIL', type: 'text', group: 'id', mono: true, placeholder: '20-12345678-9' },
    { key: 'legajo',    label: 'Legajo', type: 'number', group: 'id', mono: true },
    { key: 'fechaNacimiento', label: 'Fecha de nacimiento', type: 'date', group: 'id' },
    { key: 'telefono',  label: 'Teléfono', type: 'text', group: 'contacto', mono: true, placeholder: '221 555 1234' },
    { key: 'domicilio', label: 'Domicilio', type: 'text', group: 'contacto', wide: true },
    { key: 'fechaIngreso', label: 'Fecha de ingreso', type: 'date', group: 'doc' },
    { key: 'vencRegistro', label: 'Venc. Registro', type: 'date', group: 'doc', expiry: true },
    { key: 'vencCma',   label: 'Venc. CMA / Lib. Sanitaria', type: 'date', group: 'doc', expiry: true },
    { key: 'condicion', label: 'Condición / CMA', type: 'list', options: ['CMA', 'CMA / Maniobrista', 'No Apto / CMA', 'Delegado'], group: 'doc' },
    { key: 'registroActualizado', label: 'Registro actualizado', type: 'select', options: ['', 'Chequeado', 'Espeando'], group: 'doc' },
    { key: 'alertas',   label: 'Alertas / Control de datos', type: 'text', group: 'doc', wide: true }
  ];
  var GROUPS = [
    { id: 'id', title: 'Identificación' },
    { id: 'contacto', title: 'Contacto' },
    { id: 'doc', title: 'Documentación y habilitaciones' }
  ];

  var st = {
    people: [],
    source: '',          // 'sheet' | 'demo'
    loadedAt: 0,
    loading: false,
    error: '',
    filter: { status: 'ALL', ubic: 'ALL', rol: 'ALL', q: '' },
    current: null,       // persona abierta (o {isNew:true})
    editing: false
  };
  var dom = {};
  var App, U;
  var refreshTimer = null;

  document.addEventListener('DOMContentLoaded', function () {
    App = window.FleetApp;
    if (!App) return;
    U = App.utils;
    cacheDom();
    if (!dom.view) return;
    bindEvents();
    if (document.body.getAttribute('data-view') === 'conductores') onEnterView();
  });

  document.addEventListener('fleet:view', function (e) {
    if (!dom.view) return;
    if (e.detail && e.detail.view === 'conductores') onEnterView();
    else stopAutoRefresh();
  });

  function onEnterView() {
    if (!st.loadedAt || (Date.now() - st.loadedAt) > 60 * 1000) load(false);
    else render();
    startAutoRefresh();
    setTimeout(function () { if (dom.search && dom.modalBackdrop.hidden) dom.search.focus(); }, 60);
  }

  function startAutoRefresh() {
    stopAutoRefresh();
    refreshTimer = setInterval(function () {
      if (document.body.getAttribute('data-view') === 'conductores' && dom.modalBackdrop.hidden) load(false);
    }, REFRESH_MS);
  }
  function stopAutoRefresh() {
    if (refreshTimer) clearInterval(refreshTimer);
    refreshTimer = null;
  }

  /* ------------------------------------------------------------------------
     DOM / EVENTOS
     ------------------------------------------------------------------------ */

  function cacheDom() {
    var $ = function (id) { return document.getElementById(id); };
    dom.view = $('viewConductores');
    dom.kpis = Array.prototype.slice.call(document.querySelectorAll('[data-cd-kpi]'));
    dom.kpiTotal = $('cdKpiTotal');
    dom.kpiTotalMeta = $('cdKpiTotalMeta');
    dom.kpiVencido = $('cdKpiVencido');
    dom.kpiProximo = $('cdKpiProximo');
    dom.kpiAlDia = $('cdKpiAlDia');
    dom.kpiSinDatos = $('cdKpiSinDatos');
    dom.ubicSeg = $('cdUbicSeg');
    dom.rolSeg = $('cdRolSeg');
    dom.search = $('cdSearch');
    dom.searchClear = $('cdSearchClear');
    dom.banner = $('cdBanner');
    dom.tbody = $('cdTableBody');
    dom.foot = $('cdFootLabel');
    dom.addBtn = $('cdAddBtn');
    dom.reloadBtn = $('cdReloadBtn');
    dom.cnt = {
      ubic: { ALL: $('cdCntUbicAll'), 'La Plata': $('cdCntUbicLp'), Moreno: $('cdCntUbicMor') },
      rol: { ALL: $('cdCntRolAll'), Conductor: $('cdCntRolCond'), 'Acompañante': $('cdCntRolAcomp') }
    };

    dom.modalBackdrop = $('cdModalBackdrop');
    dom.mClose = $('cdModalClose');
    dom.mAvatar = $('cdModalAvatar');
    dom.mName = $('cdModalName');
    dom.mSub = $('cdModalSub');
    dom.mStatus = $('cdModalStatus');
    dom.mQuick = $('cdModalQuick');
    dom.mBody = $('cdModalBody');
    dom.mFeedback = $('cdModalFeedback');
    dom.mEdit = $('cdEditBtn');
    dom.mCancel = $('cdCancelBtn');
    dom.mSave = $('cdSaveBtn');
    dom.mRowInfo = $('cdModalRowInfo');
  }

  function bindEvents() {
    dom.kpis.forEach(function (card) {
      card.addEventListener('click', function () {
        var k = card.getAttribute('data-cd-kpi');
        st.filter.status = (st.filter.status === k && k !== 'ALL') ? 'ALL' : k;
        render();
      });
    });

    dom.ubicSeg.addEventListener('click', function (e) {
      var b = e.target.closest('.seg-btn');
      if (!b) return;
      st.filter.ubic = b.getAttribute('data-cd-ubic');
      render();
    });
    dom.rolSeg.addEventListener('click', function (e) {
      var b = e.target.closest('.seg-btn');
      if (!b) return;
      st.filter.rol = b.getAttribute('data-cd-rol');
      render();
    });

    var t = null;
    dom.search.addEventListener('input', function () {
      clearTimeout(t);
      t = setTimeout(function () {
        st.filter.q = dom.search.value;
        render();
      }, 60);
    });
    dom.searchClear.addEventListener('click', function () {
      dom.search.value = '';
      st.filter.q = '';
      render();
      dom.search.focus();
    });
    dom.search.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        // Enter abre la ficha si queda una sola persona
        var first = dom.tbody.querySelector('tr[data-row]');
        if (first && dom.tbody.querySelectorAll('tr[data-row]').length === 1) openModal(Number(first.getAttribute('data-row')));
      }
    });

    dom.tbody.addEventListener('click', function (e) {
      var copy = e.target.closest('[data-copy]');
      if (copy) {
        e.stopPropagation();
        copyText(copy.getAttribute('data-copy'), copy);
        return;
      }
      if (e.target.closest('a')) { e.stopPropagation(); return; }
      var tr = e.target.closest('tr[data-row]');
      if (tr) openModal(Number(tr.getAttribute('data-row')));
    });
    dom.tbody.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var tr = e.target.closest('tr[data-row]');
      if (tr) openModal(Number(tr.getAttribute('data-row')));
    });

    dom.addBtn.addEventListener('click', function () { openNew(); });
    dom.reloadBtn.addEventListener('click', function () { load(true); });

    dom.mClose.addEventListener('click', closeModal);
    dom.modalBackdrop.addEventListener('click', function (e) { if (e.target === dom.modalBackdrop) closeModal(); });
    dom.mEdit.addEventListener('click', function () { setEditing(true); });
    dom.mCancel.addEventListener('click', function () {
      if (st.current && st.current.isNew) { closeModal(); return; }
      setEditing(false);
    });
    dom.mSave.addEventListener('click', save);
    dom.mBody.addEventListener('click', function (e) {
      var copy = e.target.closest('[data-copy]');
      if (copy) copyText(copy.getAttribute('data-copy'), copy);
    });
    dom.mQuick.addEventListener('click', function (e) {
      var copy = e.target.closest('[data-copy]');
      if (copy) copyText(copy.getAttribute('data-copy'), copy);
    });

    document.addEventListener('keydown', function (e) {
      if (document.body.getAttribute('data-view') !== 'conductores') return;
      if (!dom.modalBackdrop.hidden) {
        if (e.key === 'Escape') {
          if (st.editing && !(st.current && st.current.isNew)) setEditing(false);
          else closeModal();
        } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && st.editing) {
          save();
        }
        return;
      }
      var tag = (document.activeElement && document.activeElement.tagName) || '';
      var isTyping = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';
      if ((e.key === '/' && !isTyping) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        dom.search.focus();
        dom.search.select();
      } else if (e.key === 'Escape' && document.activeElement === dom.search && dom.search.value) {
        dom.searchClear.click();
      }
    });
  }

  /* ------------------------------------------------------------------------
     CARGA DE DATOS
     ------------------------------------------------------------------------ */

  function load(manual) {
    if (st.loading) return;
    var url = App.getScriptUrl();
    if (!url) {
      useDemo('Modo Demo: no hay conexión con la planilla configurada.');
      return;
    }
    st.loading = true;
    dom.reloadBtn.disabled = true;
    if (!st.people.length) dom.foot.textContent = 'Cargando conductores desde la planilla…';

    var sep = url.indexOf('?') === -1 ? '?' : '&';
    window.PanelAcceso.fetch(url + sep + 'module=conductores&action=list&_ts=' + Date.now(), { cache: 'no-store' })
      .then(function (resp) { return resp.json(); })
      .then(function (data) {
        if (!data || data.ok === false || !Array.isArray(data.conductores)) {
          throw new Error((data && data.error) || 'Respuesta inválida del servidor');
        }
        st.people = data.conductores.map(enrich);
        st.source = 'sheet';
        st.loadedAt = Date.now();
        st.error = '';
        render();
        if (manual) showBanner('Lista actualizada desde la planilla (' + st.people.length + ' personas).', true);
      })
      .catch(function (err) {
        st.error = err.message || String(err);
        if (!st.people.length) {
          useDemo('No se pudo leer la planilla (' + st.error + '). Mostrando datos de ejemplo. ' +
            'Si el módulo es nuevo, falta publicar Conductores.gs en Apps Script.');
        } else {
          showBanner('No se pudo actualizar (' + st.error + '). Se muestran los últimos datos.', false);
        }
      })
      .finally(function () {
        st.loading = false;
        dom.reloadBtn.disabled = false;
      });
  }

  function useDemo(msg) {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(DEMO_STORAGE_KEY) || 'null'); } catch (e) { saved = null; }
    var list = Array.isArray(saved) && saved.length ? saved : buildDemoPeople();
    st.people = list.map(enrich);
    st.source = 'demo';
    st.loadedAt = Date.now();
    render();
    if (msg) showBanner(msg, false, true);
  }

  function saveDemo() {
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(st.people.map(stripDerived)));
    } catch (e) { /* noop */ }
  }

  function stripDerived(p) {
    var o = {};
    Object.keys(p).forEach(function (k) { if (k.charAt(0) !== '_') o[k] = p[k]; });
    return o;
  }

  /* ------------------------------------------------------------------------
     REGLAS (iguales a la fórmula "Estado Documentación" del Sheet)
     ------------------------------------------------------------------------ */

  function alertDays() {
    var p = App.getParams && App.getParams();
    var d = p && Number(p.docAlertDays);
    return d > 0 ? d : 30;
  }

  function expiryInfo(val) {
    var d = val ? parseDate(val) : null;
    if (!d) return { date: null, days: null, cls: '' };
    var days = Math.round((d - U.today()) / 86400000);
    var cls = days < 0 ? 'is-neg' : (days <= alertDays() ? 'is-warn' : 'is-ok');
    return { date: d, days: days, cls: cls };
  }

  function statusFromSheet(txt) {
    var s = normalize(txt);
    if (!s) return '';
    if (s.indexOf('no apto') !== -1) return 'NO_APTO';
    if (s.indexOf('vencido') !== -1) return 'VENCIDO';
    if (s.indexOf('proximo') !== -1) return 'PROXIMO';
    if (s.indexOf('al dia') !== -1) return 'AL_DIA';
    if (s.indexOf('sin datos') !== -1) return 'SIN_DATOS';
    return '';
  }

  function computeStatus(p, reg, cma) {
    if (normalize(p.condicion).indexOf('no apto') !== -1) return 'NO_APTO';
    if (!reg.date && !cma.date) return 'SIN_DATOS';
    if ((reg.days !== null && reg.days < 0) || (cma.days !== null && cma.days < 0)) return 'VENCIDO';
    if (reg.cls === 'is-warn' || cma.cls === 'is-warn') return 'PROXIMO';
    return 'AL_DIA';
  }

  function enrich(p) {
    var reg = expiryInfo(p.vencRegistro);
    var cma = expiryInfo(p.vencCma);
    var status = statusFromSheet(p.estadoDoc) || computeStatus(p, reg, cma);
    var digits = [p.dni, p.cuil, p.legajo, p.telefono].map(function (v) { return String(v || '').replace(/\D/g, ''); }).join(' ');
    p._reg = reg;
    p._cma = cma;
    p._status = status;
    p._fullName = [p.apellido, p.nombre].filter(Boolean).join(', ');
    p._blob = normalize([p.apellido, p.nombre, p.nombre + ' ' + p.apellido, p.rol, p.ubicacion, p.dni, p.cuil, p.legajo,
      p.telefono, p.domicilio, p.condicion, p.alertas, p.estadoDoc].join(' | '));
    p._digits = digits;
    return p;
  }

  /* ------------------------------------------------------------------------
     RENDER
     ------------------------------------------------------------------------ */

  function matchesQuery(p, q) {
    if (!q) return true;
    var words = normalize(q).split(' ').filter(Boolean);
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      var wDigits = w.replace(/[.\-\s]/g, '');
      if (/^\d{3,}$/.test(wDigits)) {
        if (p._digits.indexOf(wDigits) === -1 && p._blob.indexOf(w) === -1) return false;
      } else if (p._blob.indexOf(w) === -1) {
        return false;
      }
    }
    return true;
  }

  function render() {
    var f = st.filter;
    var searched = st.people.filter(function (p) { return matchesQuery(p, f.q); });

    // Conteos de los segmentados (según búsqueda + el otro segmentado)
    var cUbic = { ALL: 0, 'La Plata': 0, Moreno: 0 };
    var cRol = { ALL: 0, Conductor: 0, 'Acompañante': 0 };
    searched.forEach(function (p) {
      if (f.rol === 'ALL' || p.rol === f.rol) {
        cUbic.ALL++;
        if (cUbic[p.ubicacion] !== undefined) cUbic[p.ubicacion]++;
      }
      if (f.ubic === 'ALL' || p.ubicacion === f.ubic) {
        cRol.ALL++;
        if (cRol[p.rol] !== undefined) cRol[p.rol]++;
      }
    });
    Object.keys(dom.cnt.ubic).forEach(function (k) { dom.cnt.ubic[k].textContent = String(cUbic[k]); });
    Object.keys(dom.cnt.rol).forEach(function (k) { dom.cnt.rol[k].textContent = String(cRol[k]); });
    setSegActive(dom.ubicSeg, 'data-cd-ubic', f.ubic);
    setSegActive(dom.rolSeg, 'data-cd-rol', f.rol);

    var pool = searched.filter(function (p) {
      if (f.ubic !== 'ALL' && p.ubicacion !== f.ubic) return false;
      if (f.rol !== 'ALL' && p.rol !== f.rol) return false;
      return true;
    });

    var counts = { VENCIDO: 0, NO_APTO: 0, PROXIMO: 0, AL_DIA: 0, SIN_DATOS: 0 };
    var nCond = 0, nAcomp = 0;
    pool.forEach(function (p) {
      counts[p._status]++;
      if (p.rol === 'Conductor') nCond++; else if (p.rol === 'Acompañante') nAcomp++;
    });
    dom.kpiTotal.textContent = String(pool.length);
    dom.kpiTotalMeta.textContent = nCond + ' conductores · ' + nAcomp + ' acompañantes';
    dom.kpiVencido.textContent = String(counts.VENCIDO + counts.NO_APTO);
    dom.kpiProximo.textContent = String(counts.PROXIMO);
    dom.kpiAlDia.textContent = String(counts.AL_DIA);
    dom.kpiSinDatos.textContent = String(counts.SIN_DATOS);
    dom.kpis.forEach(function (c) { c.classList.toggle('is-active', c.getAttribute('data-cd-kpi') === f.status); });

    var list = pool.filter(function (p) {
      if (f.status === 'ALL') return true;
      if (f.status === 'VENCIDO') return p._status === 'VENCIDO' || p._status === 'NO_APTO';
      return p._status === f.status;
    });

    // Orden: con búsqueda → por coincidencia de apellido primero; si no, ubicación + apellido (como la planilla)
    list.sort(function (a, b) {
      var c = String(a.apellido).localeCompare(String(b.apellido), 'es', { sensitivity: 'base' });
      if (c !== 0) return c;
      return String(a.nombre).localeCompare(String(b.nombre), 'es', { sensitivity: 'base' });
    });

    dom.searchClear.hidden = !f.q;

    if (!st.people.length) {
      dom.tbody.innerHTML = '<tr class="rto-empty"><td colspan="7">' + (st.loading ? 'Cargando…' : 'No hay datos.') + '</td></tr>';
    } else if (!list.length) {
      dom.tbody.innerHTML = '<tr class="rto-empty"><td colspan="7">Nadie coincide con “' + U.escapeHtml(f.q || '') + '” y estos filtros.</td></tr>';
    } else {
      dom.tbody.innerHTML = list.map(function (p) { return rowHtml(p, f.q); }).join('');
    }
    dom.foot.textContent = 'Mostrando ' + list.length + ' de ' + st.people.length + ' personas' +
      (st.source === 'demo' ? ' · Modo Demo (datos de ejemplo, los cambios quedan solo en este navegador)' : ' · Pestaña “Conductores y Acompañantes” del Maestro');
  }

  function rowHtml(p, q) {
    var meta = STATUS_META[p._status];
    var tel = String(p.telefono || '');
    var telHtml = tel
      ? '<a class="cd-tel" href="tel:' + U.escapeAttr(telHref(tel)) + '">' + hl(tel, q) + '</a>'
      : '<span class="muted">—</span>';
    return [
      '<tr data-row="' + p.row + '" tabindex="0">',
      '<td><div class="cd-person">',
      '<span class="cd-avatar ' + avatarCls(p) + '">' + U.escapeHtml(initials(p)) + '</span>',
      '<div class="cd-person-text"><div class="cd-name">' + hl(p.apellido || '', q) + '<span class="cd-name-first">' + (p.nombre ? ', ' : '') + hl(p.nombre || '', q) + '</span></div>',
      '<div class="cd-meta">' + U.escapeHtml([p.rol, p.ubicacion].filter(Boolean).join(' · ') || '—') + '</div></div>',
      '</div></td>',
      '<td class="cd-mono">' + (p.legajo ? hl(p.legajo, q) : '<span class="muted">—</span>') + '</td>',
      '<td class="cd-mono">' + (p.dni ? '<span class="cd-copyable" data-copy="' + U.escapeAttr(p.dni) + '" title="Copiar DNI">' + hl(formatDni(p.dni), q) + '</span>' : '<span class="muted">—</span>') + '</td>',
      '<td class="cd-mono">' + telHtml + '</td>',
      '<td>' + dateCell(p._reg) + '</td>',
      '<td>' + dateCell(p._cma) + '</td>',
      '<td><span class="rto-status-chip ' + meta.cls + '">' + meta.label + '</span></td>',
      '</tr>'
    ].join('');
  }

  function dateCell(info) {
    if (!info.date) return '<span class="muted">—</span>';
    var hint = info.days < 0 ? 'Vencido hace ' + Math.abs(info.days) + ' d' : (info.days === 0 ? 'Vence hoy' : 'Faltan ' + info.days + ' d');
    return '<span class="cd-date ' + info.cls + '" title="' + U.escapeAttr(hint) + '">' + U.formatDate(info.date) + '</span>';
  }

  /* ------------------------------------------------------------------------
     FICHA (MODAL)
     ------------------------------------------------------------------------ */

  function findByRow(row) {
    for (var i = 0; i < st.people.length; i++) if (st.people[i].row === row) return st.people[i];
    return null;
  }

  function openModal(row) {
    var p = findByRow(row);
    if (!p) return;
    st.current = p;
    dom.mFeedback.hidden = true;
    setEditing(false);
    dom.modalBackdrop.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function openNew() {
    st.current = {
      isNew: true, row: 0,
      ubicacion: st.filter.ubic !== 'ALL' ? st.filter.ubic : 'La Plata',
      rol: st.filter.rol !== 'ALL' ? st.filter.rol : 'Conductor'
    };
    dom.mFeedback.hidden = true;
    setEditing(true);
    dom.modalBackdrop.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    dom.modalBackdrop.hidden = true;
    st.current = null;
    st.editing = false;
    document.body.style.overflow = '';
  }

  function setEditing(on) {
    st.editing = on;
    renderModal();
    if (on) {
      var first = dom.mBody.querySelector('input, select');
      if (first) setTimeout(function () { first.focus(); }, 30);
    }
  }

  function renderModal() {
    var p = st.current;
    if (!p) return;
    var isNew = Boolean(p.isNew);

    dom.mAvatar.className = 'cd-avatar cd-avatar-lg ' + (isNew ? 'cd-av-new' : avatarCls(p));
    dom.mAvatar.textContent = isNew ? '+' : initials(p);
    dom.mName.textContent = isNew ? 'Nueva persona' : (p._fullName || 'Sin nombre');
    dom.mSub.textContent = isNew
      ? 'Se agrega como una fila nueva en la planilla, en orden alfabético dentro de su ubicación.'
      : [p.rol, p.ubicacion, p.legajo ? 'Legajo ' + p.legajo : ''].filter(Boolean).join(' · ');
    if (isNew) {
      dom.mStatus.hidden = true;
    } else {
      var meta = STATUS_META[p._status];
      dom.mStatus.hidden = false;
      dom.mStatus.className = 'rto-status-chip ' + meta.cls;
      dom.mStatus.textContent = meta.label;
    }

    // Acciones rápidas
    var quick = [];
    if (!isNew && !st.editing) {
      if (p.telefono) {
        quick.push('<a class="btn btn-secondary btn-sm" href="tel:' + U.escapeAttr(telHref(p.telefono)) + '">Llamar</a>');
        var wa = waNumber(p.telefono);
        if (wa) quick.push('<a class="btn btn-secondary btn-sm" href="https://wa.me/' + wa + '" target="_blank" rel="noopener">WhatsApp</a>');
        quick.push('<button type="button" class="btn btn-ghost btn-sm" data-copy="' + U.escapeAttr(p.telefono) + '">Copiar teléfono</button>');
      }
      if (p.dni) quick.push('<button type="button" class="btn btn-ghost btn-sm" data-copy="' + U.escapeAttr(p.dni) + '">Copiar DNI</button>');
    }
    dom.mQuick.innerHTML = quick.join('');
    dom.mQuick.hidden = !quick.length;

    dom.mBody.innerHTML = st.editing ? formHtml(p) : readHtml(p);

    dom.mEdit.hidden = st.editing;
    dom.mCancel.hidden = !st.editing;
    if (!dom.mSave.classList.contains('is-loading')) U.setBtnState(dom.mSave, '');
    dom.mSave.hidden = !st.editing;
    dom.mSave.textContent = isNew ? 'Agregar a la planilla' : 'Guardar cambios';
    dom.mRowInfo.textContent = isNew ? '' : (st.source === 'demo' ? 'Modo Demo' : 'Fila ' + p.row + ' de la planilla');
  }

  function readHtml(p) {
    return GROUPS.map(function (g) {
      var items = FIELDS.filter(function (f) { return f.group === g.id; }).map(function (f) {
        var v = p[f.key];
        var html;
        if (!v) {
          html = '<span class="muted">—</span>';
        } else if (f.type === 'date') {
          var info = f.expiry ? (f.key === 'vencRegistro' ? p._reg : p._cma) : null;
          var d = parseDate(v);
          html = d ? U.escapeHtml(U.formatDate(d)) : U.escapeHtml(v);
          if (info && info.date) {
            var hint = info.days < 0 ? 'vencido hace ' + Math.abs(info.days) + (Math.abs(info.days) === 1 ? ' día' : ' días')
              : (info.days === 0 ? 'vence hoy' : 'faltan ' + info.days + (info.days === 1 ? ' día' : ' días'));
            html = '<span class="cd-date ' + info.cls + '">' + html + '</span><span class="cd-days">' + hint + '</span>';
          } else if (f.key === 'fechaNacimiento' && d) {
            html += '<span class="cd-days">' + age(d) + ' años</span>';
          } else if (f.key === 'fechaIngreso' && d) {
            html += '<span class="cd-days">' + seniority(d) + '</span>';
          }
        } else if (f.key === 'dni') {
          html = '<span class="cd-copyable" data-copy="' + U.escapeAttr(v) + '" title="Copiar">' + U.escapeHtml(formatDni(v)) + '</span>';
        } else if (f.key === 'cuil' || f.key === 'legajo') {
          html = '<span class="cd-copyable" data-copy="' + U.escapeAttr(v) + '" title="Copiar">' + U.escapeHtml(v) + '</span>';
        } else if (f.key === 'telefono') {
          html = '<a class="cd-tel" href="tel:' + U.escapeAttr(telHref(v)) + '">' + U.escapeHtml(v) + '</a>';
        } else {
          html = U.escapeHtml(v);
        }
        return '<div class="cd-field' + (f.wide ? ' is-wide' : '') + '"><span class="cd-field-label">' + U.escapeHtml(f.label) + '</span>' +
          '<span class="cd-field-value' + (f.mono ? ' cd-mono' : '') + '">' + html + '</span></div>';
      });
      if (g.id === 'doc') {
        items.push('<div class="cd-field"><span class="cd-field-label">Docs. vencidos (planilla)</span><span class="cd-field-value">' +
          U.escapeHtml(p.docsVencidos !== undefined && p.docsVencidos !== '' ? String(p.docsVencidos) : '—') + '</span></div>');
      }
      return '<section class="cd-group"><h3>' + U.escapeHtml(g.title) + '</h3><div class="cd-grid">' + items.join('') + '</div></section>';
    }).join('');
  }

  function formHtml(p) {
    var conds = uniqueValues('condicion', FIELDS[13].options);
    var html = GROUPS.map(function (g) {
      var items = FIELDS.filter(function (f) { return f.group === g.id; }).map(function (f) {
        var id = 'cdF_' + f.key;
        var v = p[f.key] === undefined || p[f.key] === null ? '' : String(p[f.key]);
        var input;
        if (f.type === 'select') {
          var opts = f.options.slice();
          if (v && opts.indexOf(v) === -1) opts.push(v);
          input = '<select id="' + id + '" class="apple-select" data-field="' + f.key + '">' + opts.map(function (o) {
            return '<option value="' + U.escapeAttr(o) + '"' + (o === v ? ' selected' : '') + '>' + U.escapeHtml(o || '—') + '</option>';
          }).join('') + '</select>';
        } else if (f.type === 'date') {
          var d = v ? parseDate(v) : null;
          var iso = d ? toIso(d) : '';
          input = '<input type="date" id="' + id + '" class="apple-input" data-field="' + f.key + '" value="' + U.escapeAttr(iso) + '" />';
          if (v && !d) input += '<span class="field-help">Valor actual no reconocido como fecha: “' + U.escapeHtml(v) + '”.</span>';
        } else {
          var listAttr = f.type === 'list' ? ' list="cdCondicionList"' : '';
          var mode = f.type === 'number' ? ' inputmode="numeric"' : (f.key === 'telefono' ? ' inputmode="tel"' : '');
          input = '<input type="text" id="' + id + '" class="apple-input' + (f.mono ? ' cd-mono' : '') + '" data-field="' + f.key + '" value="' +
            U.escapeAttr(f.key === 'dni' && v ? formatDni(v) : v) + '"' + listAttr + mode + ' placeholder="' + U.escapeAttr(f.placeholder || '') + '" autocomplete="off" spellcheck="false" />';
        }
        return '<div class="form-field cd-form-field' + (f.wide ? ' is-wide' : '') + '"><label for="' + id + '">' + U.escapeHtml(f.label) +
          (f.required ? ' <span class="cd-req">*</span>' : '') + '</label>' + input + '</div>';
      });
      return '<section class="cd-group"><h3>' + U.escapeHtml(g.title) + '</h3><div class="cd-grid">' + items.join('') + '</div></section>';
    }).join('');
    html += '<datalist id="cdCondicionList">' + conds.map(function (c) { return '<option value="' + U.escapeAttr(c) + '"></option>'; }).join('') + '</datalist>';
    html += '<p class="field-help">“Docs. vencidos” y “Estado documentación” los calcula la planilla con sus fórmulas. Ctrl+Enter guarda · Esc cancela.</p>';
    return html;
  }

  function readForm() {
    var out = {};
    Array.prototype.forEach.call(dom.mBody.querySelectorAll('[data-field]'), function (el) {
      var key = el.getAttribute('data-field');
      var v = String(el.value || '').replace(/\s+/g, ' ').trim();
      if (key === 'dni' || key === 'legajo') v = v.replace(/[.\s]/g, '');
      out[key] = v;
    });
    return out;
  }

  function sameValue(key, oldVal, newVal) {
    var o = oldVal === undefined || oldVal === null ? '' : String(oldVal).trim();
    var f = null;
    for (var i = 0; i < FIELDS.length; i++) if (FIELDS[i].key === key) f = FIELDS[i];
    if (f && f.type === 'date') {
      var d = o ? parseDate(o) : null;
      o = d ? toIso(d) : o;
    }
    if (key === 'dni' || key === 'legajo') o = o.replace(/[.\s]/g, '');
    return o === newVal;
  }

  function save() {
    var p = st.current;
    if (!p || !st.editing) return;
    var values = readForm();
    if (!values.apellido || !values.nombre) {
      showModalFeedback('Apellido y nombre son obligatorios.', false);
      return;
    }
    if (values.dni && !/^\d{6,9}$/.test(values.dni)) {
      showModalFeedback('El DNI debe tener solo números (6 a 9 dígitos).', false);
      return;
    }
    if (p.isNew && values.dni) {
      var dup = st.people.filter(function (x) { return String(x.dni) === values.dni; })[0];
      if (dup) { showModalFeedback('Ya existe ' + dup._fullName + ' con ese DNI.', false); return; }
    }

    var changes = {};
    Object.keys(values).forEach(function (k) {
      if (p.isNew ? values[k] !== '' : !sameValue(k, p[k], values[k])) changes[k] = values[k];
    });
    if (!Object.keys(changes).length) {
      setEditing(false);
      showModalFeedback('No había cambios para guardar.', true);
      return;
    }

    if (st.source === 'demo') {
      var target = p.isNew ? { row: nextDemoRow() } : p;
      Object.keys(changes).forEach(function (k) { target[k] = changes[k]; });
      target.estadoDoc = '';
      enrich(target);
      if (p.isNew) st.people.push(target);
      st.current = target;
      saveDemo();
      render();
      setEditing(false);
      flashSaved();
      showModalFeedback('Modo Demo: guardado solo en este navegador.', true);
      return;
    }

    setBusy(true);
    showModalFeedback(p.isNew ? 'Agregando a la planilla…' : 'Guardando en la planilla…', true);
    var body = p.isNew
      ? { module: 'conductores', action: 'add', fields: changes }
      : { module: 'conductores', action: 'update', row: p.row, match: { dni: p.dni, apellido: p.apellido, nombre: p.nombre }, fields: changes };

    var saved = false;
    App.postAction(body)
      .then(function (data) {
        var fresh = data.conductor ? enrich(data.conductor) : null;
        if (p.isNew) {
          // Las filas de abajo se corrieron una posición: recargar la lista completa
          if (fresh) { st.current = fresh; st.people.push(fresh); }
          load(false);
        } else if (fresh) {
          var idx = st.people.indexOf(p);
          if (fresh.row !== p.row) { load(false); }
          if (idx !== -1) st.people[idx] = fresh;
          st.current = fresh;
        }
        render();
        setEditing(false);
        saved = true;
        showModalFeedback(p.isNew
          ? 'Listo: ' + (fresh ? fresh._fullName : '') + ' quedó en la fila ' + (fresh ? fresh.row : '?') + ' de la planilla.'
          : 'Listo: ' + (data.changed || 0) + (data.changed === 1 ? ' dato actualizado' : ' datos actualizados') + ' en la planilla.', true);
      })
      .catch(function (err) {
        showModalFeedback('No se pudo guardar (' + err.message + ').', false);
      })
      .finally(function () {
        setBusy(false);
        if (saved) flashSaved();
      });
  }

  function setBusy(b) {
    U.setBtnState(dom.mSave, b ? 'loading' : '');
    dom.mCancel.disabled = b;
  }

  // La ficha ya volvió a lectura: el botón queda un momento a la vista para confirmar
  function flashSaved() {
    dom.mSave.hidden = false;
    U.setBtnState(dom.mSave, 'saved');
    clearTimeout(flashSaved._t);
    flashSaved._t = setTimeout(function () { dom.mSave.hidden = !st.editing; }, 1150);
  }

  /* ------------------------------------------------------------------------
     UTILIDADES
     ------------------------------------------------------------------------ */

  // Fechas de la planilla: ISO (AAAA-MM-DD) desde 1900 (nacimientos) o el parser del panel para texto
  function parseDate(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || '').trim());
    if (m) {
      var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
      var dt = new Date(y, mo - 1, d);
      if (y >= 1900 && dt.getMonth() === mo - 1 && dt.getDate() === d) return dt;
      return null;
    }
    return U.parseDate(v);
  }

  function normalize(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
  }

  // Resalta la búsqueda sin romper el escape
  function hl(text, q) {
    var t = String(text || '');
    if (!q) return U.escapeHtml(t);
    var words = normalize(q).split(' ').filter(function (w) { return w.length >= 2; });
    if (!words.length) return U.escapeHtml(t);
    var norm = normalize(t);
    if (norm.length !== t.length) return U.escapeHtml(t); // por seguridad (caracteres compuestos)
    var marks = new Array(t.length);
    words.forEach(function (w) {
      var from = 0, i;
      while ((i = norm.indexOf(w, from)) !== -1) {
        for (var k = i; k < i + w.length; k++) marks[k] = true;
        from = i + w.length;
      }
    });
    var out = '', open = false;
    for (var c = 0; c < t.length; c++) {
      if (marks[c] && !open) { out += '<mark>'; open = true; }
      if (!marks[c] && open) { out += '</mark>'; open = false; }
      out += U.escapeHtml(t.charAt(c));
    }
    if (open) out += '</mark>';
    return out;
  }

  function setSegActive(seg, attr, val) {
    Array.prototype.forEach.call(seg.querySelectorAll('.seg-btn'), function (b) {
      b.classList.toggle('is-active', b.getAttribute(attr) === val);
    });
  }

  function initials(p) {
    var a = String(p.apellido || '').trim().charAt(0);
    var n = String(p.nombre || '').trim().charAt(0);
    return (n + a).toUpperCase() || '?';
  }

  function avatarCls(p) {
    return p.rol === 'Acompañante' ? 'cd-av-acomp' : 'cd-av-cond';
  }

  function formatDni(v) {
    var d = String(v || '').replace(/\D/g, '');
    if (!d) return String(v || '');
    return d.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function telHref(tel) {
    var d = String(tel || '').replace(/[^\d+]/g, '');
    return d;
  }

  // Número para WhatsApp (Argentina): 54 + 9 + característica + número, sin 0 ni 15
  function waNumber(tel) {
    var d = String(tel || '').replace(/\D/g, '');
    if (!d) return '';
    if (d.indexOf('54') === 0 && d.length >= 12) return d.charAt(2) === '9' ? d : '549' + d.slice(2);
    if (d.charAt(0) === '0') d = d.slice(1);
    if (d.length === 12 && d.indexOf('15') !== -1) d = d.replace(/^(\d{2,4})15/, '$1');
    if (d.length !== 10) return '';
    return '549' + d;
  }

  function age(d) {
    var t = U.today();
    var a = t.getFullYear() - d.getFullYear();
    if (t.getMonth() < d.getMonth() || (t.getMonth() === d.getMonth() && t.getDate() < d.getDate())) a--;
    return a;
  }

  function seniority(d) {
    var t = U.today();
    var months = (t.getFullYear() - d.getFullYear()) * 12 + (t.getMonth() - d.getMonth());
    if (t.getDate() < d.getDate()) months--;
    if (months < 0) return '';
    var y = Math.floor(months / 12), m = months % 12;
    if (!y) return m + (m === 1 ? ' mes' : ' meses') + ' en la empresa';
    return y + (y === 1 ? ' año' : ' años') + (m ? ' y ' + m + (m === 1 ? ' mes' : ' meses') : '') + ' en la empresa';
  }

  function toIso(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function uniqueValues(key, base) {
    var seen = {};
    var out = [];
    base.concat(st.people.map(function (p) { return p[key]; })).forEach(function (v) {
      if (v && !seen[v]) { seen[v] = true; out.push(v); }
    });
    return out;
  }

  function nextDemoRow() {
    var max = 2;
    st.people.forEach(function (p) { if (p.row > max) max = p.row; });
    return max + 1;
  }

  function copyText(text, el) {
    var done = function () {
      if (!el || el.classList.contains('is-copied')) return;
      // En los datos el aviso sale al lado (CSS); en los botones reemplaza el texto
      var label = el.tagName === 'BUTTON' ? el.textContent : '';
      el.classList.add('is-copied');
      if (label) {
        el.style.minWidth = el.offsetWidth + 'px';
        el.textContent = 'Copiado ✓';
      }
      setTimeout(function () {
        el.classList.remove('is-copied');
        if (label) {
          el.textContent = label;
          el.style.minWidth = '';
        }
      }, 1100);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(String(text)).then(done, function () { fallbackCopy(text); done(); });
    } else {
      fallbackCopy(text);
      done();
    }
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = String(text);
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) { /* noop */ }
    document.body.removeChild(ta);
  }

  function showBanner(msg, ok, sticky) {
    dom.banner.hidden = false;
    dom.banner.textContent = msg;
    dom.banner.classList.toggle('is-ok', ok);
    dom.banner.classList.toggle('is-err', !ok);
    clearTimeout(showBanner._t);
    if (!sticky) showBanner._t = setTimeout(function () { dom.banner.hidden = true; }, ok ? 2500 : 9000);
  }

  function showModalFeedback(msg, ok) {
    dom.mFeedback.hidden = false;
    dom.mFeedback.textContent = msg;
    dom.mFeedback.classList.toggle('is-ok', ok);
    dom.mFeedback.classList.toggle('is-err', !ok);
  }

  /* ------------------------------------------------------------------------
     DEMO (personas ficticias)
     ------------------------------------------------------------------------ */

  function buildDemoPeople() {
    var apellidos = ['Álvarez', 'Benítez', 'Castro', 'Domínguez', 'Escobar', 'Fernández', 'Giménez', 'Herrera', 'Ibarra', 'Juárez',
      'Ledesma', 'Medina', 'Núñez', 'Ortiz', 'Paz', 'Quiroga', 'Ríos', 'Sosa', 'Torres', 'Vera', 'Zalazar', 'Acuña', 'Bravo', 'Correa'];
    var nombres = ['Juan Pablo', 'Martín', 'Lucas Ezequiel', 'Diego', 'Sergio Daniel', 'Matías', 'Cristian', 'Gabriel', 'Nicolás',
      'Leandro', 'Pablo Andrés', 'Hernán', 'Walter', 'Ramiro', 'Facundo', 'Damián', 'Gustavo', 'Emanuel', 'Brian', 'Hugo', 'Ariel', 'Darío', 'Fabián', 'Rubén'];
    var seed = 20261221;
    function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
    var today = new Date();
    function isoOffset(days) {
      var d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
      return toIso(d);
    }
    var out = [];
    for (var i = 0; i < apellidos.length; i++) {
      var r = rnd();
      var hasDocs = r > 0.25;
      var dni = String(25000000 + Math.floor(rnd() * 20000000));
      out.push({
        row: i + 3,
        ubicacion: i < 14 ? 'La Plata' : 'Moreno',
        rol: rnd() > 0.28 ? 'Conductor' : 'Acompañante',
        apellido: apellidos[i],
        nombre: nombres[i],
        dni: dni,
        cuil: '20-' + dni + '-' + Math.floor(rnd() * 10),
        legajo: String(3000 + Math.floor(rnd() * 3500)),
        fechaNacimiento: isoOffset(-Math.floor(9000 + rnd() * 9000)),
        telefono: i < 14 ? '221 ' + String(400 + Math.floor(rnd() * 500)) + ' ' + String(1000 + Math.floor(rnd() * 8999))
          : '11 ' + String(5000 + Math.floor(rnd() * 4000)) + ' ' + String(1000 + Math.floor(rnd() * 8999)),
        domicilio: 'Calle ' + (1 + Math.floor(rnd() * 600)) + ' N° ' + (100 + Math.floor(rnd() * 4000)),
        fechaIngreso: isoOffset(-Math.floor(200 + rnd() * 4000)),
        vencRegistro: hasDocs ? isoOffset(Math.floor(-120 + rnd() * 700)) : '',
        vencCma: hasDocs ? isoOffset(Math.floor(-60 + rnd() * 500)) : '',
        condicion: hasDocs ? 'CMA' : '',
        docsVencidos: '',
        estadoDoc: '',
        alertas: '',
        registroActualizado: rnd() > 0.85 ? 'Chequeado' : ''
      });
    }
    return out;
  }
})();
