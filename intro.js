/**
 * ============================================================================
 * INTRO: el camión NINI recorrido hasta entrar al furgón
 * - Con scroll (o arrastre en celular) se avanza a mano; con Enter, Espacio o "Ingresar"
 *   se reproduce sola hasta el final. Mover el mouse no hace nada.
 * - Dibuja en un <canvas> los cuadros de assets/intro-frames (se precargan de a saltos,
 *   así hay algo cercano para mostrar aunque falte bajar el resto).
 * - Se muestra una vez por sesión. El logo de la barra superior la repite.
 * - Con movimiento reducido no aparece.
 * - Al terminar no queda nada: ni nodo, ni listeners, ni requestAnimationFrame.
 * Se carga en el <head> para tapar el panel antes del primer pintado.
 * ============================================================================
 */
(function () {
  'use strict';

  var TOTAL = 73;
  var RUTA = 'assets/intro-frames/frame_';
  var CLAVE_SESION = 'nini_flota_intro_vista';
  var SALIDA = 0.96;          // desde acá el furgón ya está en negro
  var AMORTIGUACION = 5;      // por segundo; equivale a 0.08 por cuadro a 60 fps
  var AMORTIGUACION_AUTO = 14; // reproducción sola: sin cola al final
  var RECORRIDO_RUEDA = 1000; // px de scroll para ver toda la secuencia
  var SEGUNDOS_AUTO = 1.5;    // secuencia completa con Enter, Espacio o Ingresar
  var ESPERA_MAXIMA = 2;      // s que la reproducción aguarda cuadros que todavía no bajaron

  var raiz = document.documentElement;
  var activa = false;
  var alTerminar = [];

  // Se consulta en cada uso: el usuario puede cambiarlo con la página abierta
  function movimientoReducido() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function yaVista() {
    try { return sessionStorage.getItem(CLAVE_SESION) === '1'; } catch (e) { return false; }
  }

  function marcarVista() {
    try { sessionStorage.setItem(CLAVE_SESION, '1'); } catch (e) { /* se verá de nuevo al recargar */ }
  }

  function urlCuadro(i) {
    return RUTA + ('00' + (i + 1)).slice(-3) + '.webp';
  }

  function limitar(v) {
    return Math.max(0, Math.min(1, v));
  }

  function montar(devolverFoco) {
    var tactil = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    var capa = document.createElement('div');
    capa.className = 'intro';
    capa.tabIndex = -1;
    capa.setAttribute('role', 'dialog');
    capa.setAttribute('aria-modal', 'true');
    capa.setAttribute('aria-label', 'Bienvenida a Flota');
    capa.innerHTML =
      '<canvas class="intro-lienzo" width="1920" height="1080" aria-hidden="true"></canvas>' +
      '<div class="intro-vineta" aria-hidden="true"></div>' +
      '<div class="intro-marca"><span>Flota</span></div>' +
      '<button type="button" class="btn btn-secondary intro-saltar">Saltar</button>' +
      '<div class="intro-pie">' +
        '<p class="intro-pista">' +
          (tactil ? 'Deslizá hacia arriba para ingresar' : 'Hacé scroll, o apretá Enter o Espacio, para ingresar') +
        '</p>' +
        '<button type="button" class="btn btn-secondary intro-ingresar">Ingresar</button>' +
      '</div>' +
      '<div class="intro-progreso" aria-hidden="true"><span></span></div>';

    var logo = document.querySelector('.brand-logo');
    var marca = capa.querySelector('.intro-marca');
    if (logo) marca.insertBefore(logo.cloneNode(true), marca.firstChild);

    var lienzo = capa.querySelector('canvas');
    var ctx = lienzo.getContext('2d');
    var barra = capa.querySelector('.intro-progreso span');
    var pie = capa.querySelector('.intro-pie');

    var imagenes = [];
    var listas = [];
    var resueltos = []; // cargados o fallidos
    var espera = 0;
    var escuchas = [];
    var inertes = [];
    var meta = 0;
    var actual = 0;
    var automatico = false;
    var saliendo = false;
    var retirada = false;
    var pedido = 0;
    var ultimo = 0;
    var dibujado = -1;
    var toqueY = null;

    function escuchar(nodo, tipo, fn, opciones) {
      nodo.addEventListener(tipo, fn, opciones);
      escuchas.push([nodo, tipo, fn, opciones]);
    }

    /* --- Cuadros --- */

    function precargar() {
      var orden = [0];
      var pedidos = { 0: true };
      var saltos = [12, 6, 3, 1];
      var enCurso = 0;
      var s, i;
      for (s = 0; s < saltos.length; s++) {
        for (i = 0; i < TOTAL; i += saltos[s]) {
          if (!pedidos[i]) { pedidos[i] = true; orden.push(i); }
        }
      }

      function siguiente() {
        while (activa && enCurso < 6 && orden.length) {
          enCurso++;
          cargar(orden.shift());
        }
      }

      function cargar(n) {
        var img = new Image();
        function fin(ok) {
          enCurso--;
          if (!activa) return;
          resueltos[n] = true;
          if (ok) {
            listas[n] = true;
            pedirCuadro();
          } else if (n === 0) {
            salir(true); // sin el primer cuadro no hay intro que mostrar
            return;
          }
          siguiente();
        }
        img.onload = function () {
          if (!img.decode) { fin(true); return; }
          // Decodificar antes evita un tirón la primera vez que se dibuja
          img.decode().then(function () { fin(true); }, function () { fin(true); });
        };
        img.onerror = function () { fin(false); };
        imagenes[n] = img;
        img.src = urlCuadro(n);
      }

      // El primero va solo: es lo que se ve al llegar
      cargar(orden.shift());
      enCurso = 1;
    }

    function masCercano(n) {
      var d;
      for (d = 0; d < TOTAL; d++) {
        if (listas[n - d]) return n - d;
        if (listas[n + d]) return n + d;
      }
      return -1;
    }

    function dibujar() {
      var n = masCercano(Math.round(actual * (TOTAL - 1)));
      if (n !== -1 && n !== dibujado) {
        ctx.drawImage(imagenes[n], 0, 0, lienzo.width, lienzo.height);
        dibujado = n;
      }
      barra.style.transform = 'scaleX(' + actual.toFixed(4) + ')';
      pie.classList.toggle('is-oculto', actual > 0.12);
      // El logo se va antes del cruce: si no, se ve doble sobre el de la barra superior
      capa.classList.toggle('is-final', actual > 0.85);
      // En pantallas verticales el recorte empieza en la cabina y termina centrado en las puertas
      lienzo.style.objectPosition = window.innerWidth < window.innerHeight
        ? (72 - 20 * Math.min(1, actual / 0.7)).toFixed(1) + '% 50%'
        : '';
    }

    /* --- Avance --- */

    function pedirCuadro() {
      if (!pedido && activa) pedido = window.requestAnimationFrame(avanzar);
    }

    function avanzar(ahora) {
      var dt = ultimo ? Math.min(0.05, (ahora - ultimo) / 1000) : 1 / 60;
      pedido = 0;
      ultimo = ahora;

      if (automatico) {
        // Con conexión lenta espera los cuadros para que se vea completa, no a saltos
        if (espera >= ESPERA_MAXIMA || resueltos[Math.ceil(meta * (TOTAL - 1))]) meta = limitar(meta + dt / SEGUNDOS_AUTO);
        else espera += dt;
      }
      actual += (meta - actual) * (1 - Math.exp(-(automatico ? AMORTIGUACION_AUTO : AMORTIGUACION) * dt));
      if (Math.abs(meta - actual) < 0.0005) actual = meta;

      dibujar();
      if (actual >= SALIDA) { salir(false); return; }
      if (automatico || actual !== meta) pedirCuadro();
      else ultimo = 0; // quieto: el bucle se detiene hasta el próximo movimiento
    }

    function sumar(delta) {
      if (automatico || saliendo) return;
      meta = limitar(meta + delta);
      if (meta >= SALIDA) automatico = true;
      pedirCuadro();
    }

    function ingresar() {
      automatico = true;
      pedirCuadro();
    }

    /* --- Salida --- */

    function salir(directo) {
      if (saliendo) return;
      saliendo = true;
      marcarVista();
      soltar();
      mostrarPanel();
      if (directo && actual === 0 && dibujado === -1) { retirar(); return; }
      capa.classList.add('is-saliendo');
      capa.addEventListener('transitionend', function (e) {
        if (e.target === capa && e.propertyName === 'opacity') retirar();
      });
      window.setTimeout(retirar, 900); // por si la pestaña estaba oculta y no hubo transición
    }

    function soltar() {
      if (pedido) window.cancelAnimationFrame(pedido);
      pedido = 0;
      escuchas.forEach(function (e) { e[0].removeEventListener(e[1], e[2], e[3]); });
      escuchas = [];
    }

    function mostrarPanel() {
      raiz.classList.remove('intro-activa');
      inertes.forEach(function (n) { n.inert = false; });
      inertes = [];
    }

    function retirar() {
      if (retirada) return; // propia de esta intro: la siguiente puede haber empezado
      retirada = true;
      activa = false;
      if (capa.parentNode) capa.parentNode.removeChild(capa);
      imagenes.forEach(function (img) { img.onload = img.onerror = null; img.removeAttribute('src'); });
      imagenes = [];
      if (devolverFoco) devolverFoco.focus({ preventScroll: true });
      alTerminar.splice(0).forEach(function (fn) { fn(); });
    }

    /* --- Controles --- */

    escuchar(window, 'wheel', function (e) {
      var px = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY;
      sumar(Math.max(-160, Math.min(160, px)) / RECORRIDO_RUEDA);
    }, { passive: true });
    escuchar(capa, 'touchstart', function (e) { toqueY = e.touches[0].clientY; }, { passive: true });
    escuchar(capa, 'touchmove', function (e) {
      var y = e.touches[0].clientY;
      if (toqueY !== null) sumar((toqueY - y) / (window.innerHeight * 0.7));
      toqueY = y;
    }, { passive: true });
    escuchar(lienzo, 'click', ingresar);
    escuchar(capa.querySelector('.intro-ingresar'), 'click', ingresar);
    escuchar(capa.querySelector('.intro-saltar'), 'click', function () { salir(true); });
    // En captura: mientras está la intro, los atajos del panel no deben responder
    escuchar(window, 'keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Escape') salir(true);
      else if (e.key === 'Enter' || e.key === ' ') {
        // Con el foco en un botón, la tecla es de ese botón
        if (e.target && e.target.tagName === 'BUTTON') return;
        e.preventDefault();
        ingresar();
      }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') sumar(0.05);
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') sumar(-0.05);
    }, true);

    Array.prototype.forEach.call(document.body.children, function (n) {
      if (!n.inert) { n.inert = true; inertes.push(n); }
    });
    document.body.appendChild(capa);
    capa.focus({ preventScroll: true });
    precargar();
  }

  function abrir(devolverFoco) {
    if (activa || movimientoReducido()) return;
    activa = true;
    raiz.classList.add('intro-activa');
    montar(devolverFoco);
  }

  if (!yaVista() && !movimientoReducido()) {
    activa = true;
    raiz.classList.add('intro-activa');
  }

  document.addEventListener('DOMContentLoaded', function () {
    ['introReplay', 'introReplayBtn'].forEach(function (id) {
      var boton = document.getElementById(id);
      if (boton) boton.addEventListener('click', function () { abrir(boton); });
    });
    if (activa) montar(null);
  });

  window.FleetIntro = {
    // Ejecuta fn cuando no haya intro en pantalla (la clave de acceso espera su turno)
    despues: function (fn) {
      if (activa) alTerminar.push(fn);
      else fn();
    }
  };
})();
