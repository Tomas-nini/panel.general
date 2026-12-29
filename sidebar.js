/**
 * ============================================================================
 * MENÚ LATERAL DESLIZABLE + NAVEGACIÓN ENTRE MÓDULOS
 * - Invisible por defecto. Aparece al acercar el cursor al borde izquierdo.
 * - Cada módulo es una <main class="app-view" id="view{Nombre}">.
 * - La vista activa se guarda en el hash (#panel, #conductores, #siniestros, #rto) para poder compartir el link.
 * Para agregar un módulo: sumar un <a class="side-nav-item" data-view="x"> y un
 * <main class="app-view" id="viewX">, y registrarlo en VIEWS.
 * ============================================================================
 */
(function () {
  'use strict';

  var VIEWS = {
    panel: { id: 'viewPanel', title: 'Panel de flota' },
    conductores: { id: 'viewConductores', title: 'Conductores' },
    siniestros: { id: 'viewSiniestros', title: 'Siniestros' },
    rto: { id: 'viewRto', title: 'Control RTO' }
  };
  var DEFAULT_VIEW = 'panel';
  var CLOSE_DELAY_MS = 260;

  var nav, hotzone, closeTimer = null, currentView = null;

  document.addEventListener('DOMContentLoaded', function () {
    nav = document.getElementById('sideNav');
    hotzone = document.getElementById('sideHotzone');
    if (!nav || !hotzone) return;

    hotzone.addEventListener('mouseenter', openNav);
    hotzone.addEventListener('mouseleave', scheduleClose); // si el cursor solo pasó por el borde
    hotzone.addEventListener('click', openNav); // pantallas táctiles
    nav.addEventListener('mouseenter', cancelClose);
    nav.addEventListener('mouseleave', scheduleClose);

    // Cerrar al tocar fuera (táctil) o con Esc
    document.addEventListener('click', function (e) {
      if (!nav.classList.contains('is-open')) return;
      if (nav.contains(e.target) || hotzone.contains(e.target)) return;
      closeNav();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) closeNav();
    });

    nav.addEventListener('click', function (e) {
      var item = e.target.closest('.side-nav-item');
      if (!item) return;
      e.preventDefault();
      setView(item.getAttribute('data-view'), true);
      closeNav();
    });

    window.addEventListener('hashchange', function () {
      setView(readHashView(), false);
    });

    setView(readHashView(), false);
  });

  function readHashView() {
    var h = String(window.location.hash || '').replace(/^#\/?/, '').toLowerCase();
    return VIEWS[h] ? h : DEFAULT_VIEW;
  }

  function setView(name, pushHash) {
    if (!VIEWS[name]) name = DEFAULT_VIEW;
    if (name === currentView) return;
    currentView = name;

    Object.keys(VIEWS).forEach(function (key) {
      var el = document.getElementById(VIEWS[key].id);
      if (el) el.hidden = key !== name;
    });
    Array.prototype.forEach.call(nav.querySelectorAll('.side-nav-item'), function (a) {
      a.classList.toggle('is-active', a.getAttribute('data-view') === name);
    });
    document.body.setAttribute('data-view', name);

    if (pushHash) {
      if (history && history.replaceState) {
        history.replaceState(null, '', '#' + name);
      } else {
        window.location.hash = name;
      }
    }
    window.scrollTo(0, 0);
    try {
      document.dispatchEvent(new CustomEvent('fleet:view', { detail: { view: name } }));
    } catch (e) { /* noop */ }
  }

  function openNav() {
    cancelClose();
    nav.classList.add('is-open');
    nav.setAttribute('aria-hidden', 'false');
  }

  function closeNav() {
    cancelClose();
    nav.classList.remove('is-open');
    nav.setAttribute('aria-hidden', 'true');
  }

  function scheduleClose() {
    cancelClose();
    closeTimer = setTimeout(closeNav, CLOSE_DELAY_MS);
  }

  function cancelClose() {
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
  }

  window.FleetNav = {
    setView: function (name) { setView(name, true); },
    getView: function () { return currentView; }
  };
})();
