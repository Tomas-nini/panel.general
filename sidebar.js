/**
 * ============================================================================
 * MÓDULOS EN LA BARRA SUPERIOR + NAVEGACIÓN
 * - En pantallas chicas (hasta 1000px) #sideHotzone abre y cierra el menú desplegable.
 * - Cada módulo es una <main class="app-view" id="view{Nombre}">.
 * - La vista activa se guarda en el hash (#panel, #conductores, #siniestros, #rto) para poder compartir el link.
 * Para agregar un módulo: sumar un <a class="side-nav-item" data-view="x"> y un
 * <main class="app-view" id="viewX">, y registrarlo en VIEWS.
 * ============================================================================
 */
(function () {
  'use strict';

  var VIEWS = {
    panel: { id: 'viewPanel', title: 'Panel de Flota' },
    conductores: { id: 'viewConductores', title: 'Conductores' },
    siniestros: { id: 'viewSiniestros', title: 'Siniestros' },
    rto: { id: 'viewRto', title: 'Control RTO' }
  };
  var DEFAULT_VIEW = 'panel';

  var nav, hotzone, currentView = null;

  document.addEventListener('DOMContentLoaded', function () {
    nav = document.getElementById('sideNav');
    hotzone = document.getElementById('sideHotzone');
    if (!nav || !hotzone) return;

    hotzone.addEventListener('click', function () {
      toggleNav(!nav.classList.contains('is-open'));
    });

    // Cerrar al tocar fuera o con Esc
    document.addEventListener('click', function (e) {
      if (!nav.classList.contains('is-open')) return;
      if (nav.contains(e.target) || hotzone.contains(e.target)) return;
      toggleNav(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) toggleNav(false);
    });

    nav.addEventListener('click', function (e) {
      var item = e.target.closest('.side-nav-item');
      if (!item) return;
      e.preventDefault();
      setView(item.getAttribute('data-view'), true);
      toggleNav(false);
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
      var active = a.getAttribute('data-view') === name;
      a.classList.toggle('is-active', active);
      if (active) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.body.setAttribute('data-view', name);
    // El fondo depende del módulo: foto solo en body.view-panel
    Object.keys(VIEWS).forEach(function (key) {
      document.body.classList.toggle('view-' + key, key === name);
    });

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

  function toggleNav(open) {
    nav.classList.toggle('is-open', open);
    hotzone.setAttribute('aria-expanded', String(open));
  }

  window.FleetNav = {
    setView: function (name) { setView(name, true); },
    getView: function () { return currentView; }
  };
})();
