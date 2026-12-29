/**
 * CLAVE DE ACCESO DEL PANEL
 * Todos los módulos piden datos con PanelAcceso.fetch(), que agrega la clave a la
 * URL. Si el servidor la rechaza, la pide una vez, la guarda en este dispositivo
 * y repite el pedido. El control real está en apps-script/Acceso.gs.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'atego_panel_clave_v1';
  var clave = '';
  var pedidoEnCurso = null;

  try { clave = localStorage.getItem(STORAGE_KEY) || ''; } catch (e) { /* sin almacenamiento */ }

  function guardar(valor) {
    clave = valor;
    try { localStorage.setItem(STORAGE_KEY, valor); } catch (e) { /* vale para esta visita */ }
  }

  function pedirClave(mensaje) {
    // Varios módulos cargan a la vez: comparten un único cuadro.
    if (pedidoEnCurso) return pedidoEnCurso;

    pedidoEnCurso = new Promise(function (resolve) {
      var dialogo = document.createElement('dialog');
      dialogo.className = 'acceso-dialogo';
      dialogo.setAttribute('aria-labelledby', 'accesoTitulo');
      dialogo.innerHTML =
        '<form class="acceso-form">' +
          '<h2 id="accesoTitulo">Clave de acceso</h2>' +
          '<p>Ingresala una sola vez. Queda guardada en este dispositivo.</p>' +
          '<label for="accesoClave">Clave</label>' +
          '<input id="accesoClave" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX" required />' +
          '<p class="acceso-error" role="alert"></p>' +
          '<button type="submit">Entrar</button>' +
        '</form>';
      dialogo.querySelector('.acceso-error').textContent = mensaje || '';
      // Escape o "atrás" lo cierran; sin clave no hay nada que mostrar, así que se reabre.
      dialogo.addEventListener('close', function () {
        if (dialogo.isConnected) dialogo.showModal();
      });
      dialogo.querySelector('form').addEventListener('submit', function (ev) {
        ev.preventDefault();
        var valor = dialogo.querySelector('input').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (!valor) return;
        guardar(valor);
        dialogo.close();
        dialogo.remove();
        pedidoEnCurso = null;
        resolve();
      });
      function mostrar() {
        document.body.appendChild(dialogo);
        dialogo.showModal();
      }
      if (window.FleetIntro) window.FleetIntro.despues(mostrar);
      else mostrar();
    });
    return pedidoEnCurso;
  }

  function pedir(url, opciones) {
    var usada = clave;
    var destino = new URL(url);
    if (usada) destino.searchParams.set('clave', usada);

    return fetch(destino.toString(), opciones).then(function (resp) {
      return resp.clone().json().catch(function () { return null; }).then(function (data) {
        if (!data || data.code !== 'CLAVE_REQUERIDA') return resp;
        // El servidor rechaza antes de hacer nada, así que repetir un guardado es seguro.
        // Si otro módulo ya cambió la clave mientras tanto, alcanza con reintentar.
        if (usada !== clave) return pedir(url, opciones);
        return pedirClave(usada ? data.error : '').then(function () { return pedir(url, opciones); });
      });
    });
  }

  window.PanelAcceso = { fetch: pedir };
})();
