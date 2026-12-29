/**
 * ============================================================================
 * ILUSTRACIONES VECTORIALES SVG — MERCEDES-BENZ ATEGO (44 ÍTEMS OK / FALLA)
 * ============================================================================
 * 1. `renderTopDownTruckSVG(options)`
 *    Boceto arquitectónico limpio desde arriba (vista aérea vertical) para la
 *    grilla principal de ~130 camiones. Blanco puro cuando todos los ítems
 *    están OK, y pintado progresivamente (Ámbar -> Naranja -> Rojo) cuando
 *    existen ítems marcados en FALLA.
 *
 * 2. `renderDetailedAtego34SVG(options)`
 *    Vista 3/4 de la ficha: el Atego descripto en centímetros y proyectado en
 *    perspectiva, en metal grafito y vidrio ahumado. Las 9 zonas de los 44 ítems
 *    se encienden en rojo únicamente cuando presentan "FALLA" en la planilla.
 */

window.TruckSVGs = (function () {
  'use strict';

  /**
   * Genera el SVG vista aérea ("desde arriba") para cada tarjeta del panel.
   * @param {Object} opts
   * @param {string} opts.uid - ID único por tarjeta para clipPaths/gradientes
   * @param {number} opts.fillPercent - 0 a 100 (nivel de progresión por fallas)
   * @param {string} opts.severity - 'none' | 'light' | 'medium' | 'high' | 'critical'
   * @param {Array<string>} opts.brokenZones - IDs de zonas con FALLA para acentos puntuales
   */
  function renderTopDownTruckSVG(opts) {
    var uid = String(opts.uid || 'u0').replace(/[^a-zA-Z0-9_-]/g, '');
    var pct = Math.max(0, Math.min(100, Number(opts.fillPercent) || 0));
    var severity = opts.severity || 'none';
    var broken = opts.brokenZones || [];

    var palette = {
      none:     { c1: '#FFFFFF', c2: '#FFFFFF', stroke: '#2C2C2E', detail: '#8E8E93', glass: '#F2F2F7' },
      light:    { c1: '#F5D27A', c2: '#F1C24F', stroke: '#2C2C2E', detail: '#7A5900', glass: '#FFF8DB' },
      medium:   { c1: '#E8A04E', c2: '#E08A2C', stroke: '#2C2C2E', detail: '#7A3E00', glass: '#FFF1DB' },
      high:     { c1: '#FF7A70', c2: '#F2554A', stroke: '#7A110B', detail: '#6E140E', glass: '#FFE5E3' },
      critical: { c1: '#F2554A', c2: '#DE3B30', stroke: '#690B05', detail: '#5C0A05', glass: '#FFDAD7' }
    };

    var pal = palette[severity] || palette.none;

    var totalH = 192;
    var fillH = pct > 0 ? Math.max(18, Math.round((totalH * pct) / 100)) : 0;

    var hasLightIssue = broken.indexOf('luces') !== -1;
    var hasTireOrBrakeIssue = broken.indexOf('neumaticos_vigia') !== -1 || broken.indexOf('frenos_fugas') !== -1;
    var hasPalaIssue = broken.indexOf('pala_hidraulica') !== -1;

    var wheelFill = hasTireOrBrakeIssue ? '#F2554A' : '#5A616C';
    var headlampFill = hasLightIssue ? '#F2554A' : '#F5F5F7';
    var headlampStroke = hasLightIssue ? '#B80D04' : '#636366';
    var rearTailStroke = hasPalaIssue ? '#F2554A' : pal.stroke;
    var rearTailWidth = hasPalaIssue ? '3.2' : '1.6';

    return [
      '<svg class="topdown-truck-svg severity-' + severity + '" viewBox="0 0 110 216" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">',
      '  <defs>',
      '    <clipPath id="clip-body-' + uid + '">',
      '      <path d="M25,18 C25,13 32,11 55,11 C78,11 85,13 85,18 L86,58 C86,61 84,63 81,63 L29,63 C26,63 24,61 24,58 Z" />',
      '      <rect x="19" y="69" width="72" height="133" rx="3.5" />',
      '    </clipPath>',
      '    <linearGradient id="grad-fill-' + uid + '" x1="0" y1="0" x2="0" y2="1">',
      '      <stop offset="0%" stop-color="' + pal.c1 + '" />',
      '      <stop offset="100%" stop-color="' + pal.c2 + '" />',
      '    </linearGradient>',
      '  </defs>',

      '  <!-- Sombra base muy sutil debajo del camión -->',
      '  <rect x="17" y="13" width="76" height="193" rx="8" fill="rgba(0,0,0,0.03)" />',

      '  <!-- Ruedas eje delantero -->',
      '  <rect x="17.5" y="34" width="5.5" height="20" rx="2.2" fill="' + wheelFill + '" />',
      '  <rect x="87" y="34" width="5.5" height="20" rx="2.2" fill="' + wheelFill + '" />',

      '  <!-- Ruedas duales eje trasero -->',
      '  <rect x="14.5" y="148" width="5" height="27" rx="2" fill="' + wheelFill + '" />',
      '  <rect x="90.5" y="148" width="5" height="27" rx="2" fill="' + wheelFill + '" />',

      '  <!-- Cuello chasis y tanques laterales -->',
      '  <rect x="38" y="62" width="6" height="9" fill="#E5E5EA" stroke="#636366" stroke-width="1" />',
      '  <rect x="66" y="62" width="6" height="9" fill="#E5E5EA" stroke="#636366" stroke-width="1" />',
      '  <rect x="23" y="64" width="11" height="4.5" rx="1.2" fill="#FFFFFF" stroke="#636366" stroke-width="0.9" />',

      '  <!-- Base blanca pura del boceto (Cabina + Furgón) -->',
      '  <path d="M25,18 C25,13 32,11 55,11 C78,11 85,13 85,18 L86,58 C86,61 84,63 81,63 L29,63 C26,63 24,61 24,58 Z" fill="#FFFFFF" />',
      '  <rect x="19" y="69" width="72" height="133" rx="3.5" fill="#FFFFFF" />',

      '  <!-- Relleno progresivo según FALLAs del checklist (recortado exactamente a Cabina + Furgón) -->',
      (fillH > 0
        ? '  <g clip-path="url(#clip-body-' + uid + ')">' +
          '    <rect x="14" y="11" width="82" height="' + fillH + '" fill="url(#grad-fill-' + uid + ')" opacity="0.88" />' +
          (pct < 98
            ? '    <line x1="16" y1="' + (11 + fillH) + '" x2="94" y2="' + (11 + fillH) + '" stroke="' + pal.c2 + '" stroke-width="1.5" stroke-dasharray="3 2" />'
            : '') +
          '  </g>'
        : ''),

      '  <!-- Espejos retrovisores exteriores característicos del Atego -->',
      '  <path d="M24,27 L14,29 L14,38 L24,36" fill="none" stroke="' + pal.stroke + '" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />',
      '  <rect x="11.5" y="28.5" width="3.8" height="10" rx="1.5" fill="#FFFFFF" stroke="' + pal.stroke + '" stroke-width="1.2" />',
      '  <path d="M86,27 L96,29 L96,38 L86,36" fill="none" stroke="' + pal.stroke + '" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />',
      '  <rect x="94.7" y="28.5" width="3.8" height="10" rx="1.5" fill="#FFFFFF" stroke="' + pal.stroke + '" stroke-width="1.2" />',

      '  <!-- Contorno técnico de la Cabina Atego -->',
      '  <path d="M25,18 C25,13 32,11 55,11 C78,11 85,13 85,18 L86,58 C86,61 84,63 81,63 L29,63 C26,63 24,61 24,58 Z" fill="none" stroke="' + pal.stroke + '" stroke-width="1.75" />',

      '  <!-- Ópticas delanteras -->',
      '  <rect x="27" y="11.5" width="10" height="3.6" rx="1.5" fill="' + headlampFill + '" stroke="' + headlampStroke + '" stroke-width="1" />',
      '  <rect x="73" y="11.5" width="10" height="3.6" rx="1.5" fill="' + headlampFill + '" stroke="' + headlampStroke + '" stroke-width="1" />',

      '  <!-- Emblema Mercedes frontal vista superior -->',
      '  <circle cx="55" cy="14.5" r="2.6" fill="#FFFFFF" stroke="' + pal.stroke + '" stroke-width="0.9" />',

      '  <!-- Parabrisas curvo + limpiaparabrisas -->',
      '  <path d="M27.5,23 C36,20 74,20 82.5,23 L80,33 C68,31 42,31 30,33 Z" fill="' + pal.glass + '" fill-opacity="0.82" stroke="' + pal.stroke + '" stroke-width="1.2" stroke-linejoin="round" />',
      '  <line x1="35" y1="22.5" x2="49" y2="30" stroke="' + pal.detail + '" stroke-width="0.9" stroke-linecap="round" />',
      '  <line x1="59" y1="22.5" x2="73" y2="30" stroke="' + pal.detail + '" stroke-width="0.9" stroke-linecap="round" />',

      '  <!-- Escotilla de techo y nervaduras de cabina -->',
      '  <rect x="43" y="41" width="24" height="11" rx="2" fill="none" stroke="' + pal.detail + '" stroke-width="1" opacity="0.75" />',
      '  <line x1="37" y1="15" x2="41" y2="20" stroke="' + pal.detail + '" stroke-width="0.8" opacity="0.65" />',
      '  <line x1="73" y1="15" x2="69" y2="20" stroke="' + pal.detail + '" stroke-width="0.8" opacity="0.65" />',

      '  <!-- Contorno técnico de la Caja Furgón -->',
      '  <rect x="19" y="69" width="72" height="133" rx="3.5" fill="none" stroke="' + pal.stroke + '" stroke-width="1.85" />',
      '  <rect x="23" y="73" width="64" height="125" rx="1.8" fill="none" stroke="' + pal.detail + '" stroke-width="0.85" opacity="0.55" />',

      '  <!-- Costillas estructurales del techo del furgón -->',
      '  <line x1="23" y1="98"  x2="87" y2="98"  stroke="' + pal.detail + '" stroke-width="0.75" opacity="0.45" />',
      '  <line x1="23" y1="123" x2="87" y2="123" stroke="' + pal.detail + '" stroke-width="0.75" opacity="0.45" />',
      '  <line x1="23" y1="148" x2="87" y2="148" stroke="' + pal.detail + '" stroke-width="0.75" opacity="0.45" />',
      '  <line x1="23" y1="173" x2="87" y2="173" stroke="' + pal.detail + '" stroke-width="0.75" opacity="0.45" />',

      '  <!-- Pala hidráulica / cierre trasero -->',
      '  <line x1="24" y1="204.5" x2="86" y2="204.5" stroke="' + rearTailStroke + '" stroke-width="' + rearTailWidth + '" stroke-linecap="round" />',
      '</svg>'
    ].join('\n');
  }

  /* ==========================================================================
     CAMIÓN 3/4 DE LA FICHA
     El Atego se describe en centímetros y se proyecta en perspectiva:
       x = largo (0 en el paragolpes, negativo hacia atrás)
       y = ancho (-125 es el lado que se ve, +125 el opuesto)
       z = alto  (0 en el piso)
     Colores: clases `m-*` en styles.css. El volumen son degradados neutros
     encima, así una zona con falla cambia de color sin perder la forma.
     ========================================================================== */
  var OJO = { x: 1010, y: -1130, z: 205 };
  var MIRA = { x: -330, y: 10, z: 172 };
  var CAMARA = (function () {
    var fx = MIRA.x - OJO.x, fy = MIRA.y - OJO.y, fz = MIRA.z - OJO.z;
    var l = Math.sqrt(fx * fx + fy * fy + fz * fz);
    fx /= l; fy /= l; fz /= l;
    var h = Math.sqrt(fx * fx + fy * fy);
    var rx = fy / h, ry = -fx / h;
    return { f: [fx, fy, fz], r: [rx, ry, 0], u: [ry * fz, -rx * fz, rx * fy - ry * fx] };
  })();
  var ZOOM = 2140;
  var CENTRO = { x: 512, y: 520 };

  function proyectar(x, y, z) {
    var a = x - OJO.x, b = y - OJO.y, c = z - OJO.z;
    var f = CAMARA.f, r = CAMARA.r, u = CAMARA.u;
    var fondo = a * f[0] + b * f[1] + c * f[2];
    return [
      CENTRO.x + ZOOM * (a * r[0] + b * r[1]) / fondo,
      CENTRO.y - ZOOM * (a * u[0] + b * u[1] + c * u[2]) / fondo
    ];
  }

  function n1(v) { return Math.round(v * 10) / 10; }

  function trazo(pts, abierto) {
    return 'M' + pts.map(function (p) { return n1(p[0]) + ' ' + n1(p[1]); }).join('L') + (abierto ? '' : 'Z');
  }

  // Superficies: reciben dos medidas propias y devuelven el punto proyectado
  function caja(x, z) { return proyectar(x, -125, z); }            // lateral del furgón
  function cajaFrente(y, z) { return proyectar(-190, y, z); }
  function plano(y0) { return function (x, z) { return proyectar(x, y0, z); }; }
  function lado(x, z) {                                             // lateral de cabina
    return proyectar(x, -116 + Math.max(0, z - 160) * 0.07, z);
  }
  function caida(z) {                                               // inclinación del frente
    if (z < 92) return 0;
    if (z < 160) return -(z - 92) * 0.1;
    return -6.8 - (z - 160) * 0.34 - Math.max(0, z - 255) * 0.5;
  }
  function frente(y, z) {
    var ancho = 116 - Math.max(0, z - 160) * 0.07;
    var t = Math.min(1, Math.abs(y) / 116);
    return proyectar(caida(z) - 20 * Math.pow(t, 5), y * ancho / 116, z);
  }

  // Polígono sobre una superficie, subdividido para que siga la curva
  function sobre(sup, pts, abierto) {
    var out = [], i, k, a, b, tope = abierto ? pts.length - 1 : pts.length;
    for (i = 0; i < tope; i++) {
      a = pts[i]; b = pts[(i + 1) % pts.length];
      for (k = 0; k < 8; k++) out.push(sup(a[0] + (b[0] - a[0]) * k / 8, a[1] + (b[1] - a[1]) * k / 8));
    }
    if (abierto) out.push(sup(pts[tope][0], pts[tope][1]));
    return trazo(out, abierto);
  }

  // Cuadrilátero de esquinas redondeadas (puntos en orden, r en cm)
  function redondo(sup, pts, r) {
    var out = [];
    pts.forEach(function (p, i) {
      var a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length];
      var la = Math.sqrt(Math.pow(a[0] - p[0], 2) + Math.pow(a[1] - p[1], 2));
      var lb = Math.sqrt(Math.pow(b[0] - p[0], 2) + Math.pow(b[1] - p[1], 2));
      var ra = Math.min(r, la / 2) / la, rb = Math.min(r, lb / 2) / lb;
      var p0 = [p[0] + (a[0] - p[0]) * ra, p[1] + (a[1] - p[1]) * ra];
      var p1 = [p[0] + (b[0] - p[0]) * rb, p[1] + (b[1] - p[1]) * rb];
      var k, t;
      for (k = 0; k <= 5; k++) {
        t = k / 5;
        out.push([
          (1 - t) * (1 - t) * p0[0] + 2 * t * (1 - t) * p[0] + t * t * p1[0],
          (1 - t) * (1 - t) * p0[1] + 2 * t * (1 - t) * p[1] + t * t * p1[1]
        ]);
      }
    });
    return sobre(sup, out);
  }
  function rect(sup, a0, b0, a1, b1, r) {
    return redondo(sup, [[a0, b0], [a1, b0], [a1, b1], [a0, b1]], r || 0.01);
  }

  // Arco o círculo sobre una superficie
  function arco(sup, a, b, r, desde, hasta) {
    var pts = [], entero = desde === undefined, i, g;
    for (i = 0; i <= 40; i++) {
      g = entero ? i / 40 * 360 : desde + (hasta - desde) * i / 40;
      pts.push(sup(a + r * Math.cos(g * Math.PI / 180), b + r * Math.sin(g * Math.PI / 180)));
    }
    return trazo(pts, !entero);
  }

  // Envolvente de dos círculos iguales a distinta profundidad (cubiertas, tanques)
  function rodillo(x, z, r, yCerca, yLejos) {
    var pts = [], i, g;
    for (i = 0; i < 48; i++) {
      g = i / 48 * 2 * Math.PI;
      pts.push(proyectar(x + r * Math.cos(g), yCerca, z + r * Math.sin(g)));
      pts.push(proyectar(x + r * Math.cos(g), yLejos, z + r * Math.sin(g)));
    }
    return trazo(envolvente(pts));
  }
  function envolvente(pts) {
    pts.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    function cruz(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    function media(lista) {
      var m = [];
      lista.forEach(function (p) {
        while (m.length > 1 && cruz(m[m.length - 2], m[m.length - 1], p) <= 0) m.pop();
        m.push(p);
      });
      m.pop();
      return m;
    }
    return media(pts).concat(media(pts.slice().reverse()));
  }

  // Matriz para apoyar texto o el logo sobre una cara (1 unidad = 1 cm)
  function apoyar(sup, a, b) {
    var o = sup(a, b), u = sup(a + 10, b), v = sup(a, b - 10);
    return 'matrix(' + [(u[0] - o[0]) / 10, (u[1] - o[1]) / 10, (v[0] - o[0]) / 10, (v[1] - o[1]) / 10]
      .map(function (n) { return n.toFixed(4); }).join(',') + ',' + n1(o[0]) + ',' + n1(o[1]) + ')';
  }

  // Pieza con volumen: color de la zona + degradado neutro encima
  function pieza(clase, d, sombra) {
    return '<path class="' + clase + '" d="' + d + '"/>' +
      (sombra ? '<path class="m-sombra" fill="url(#at-' + sombra + ')" d="' + d + '"/>' : '');
  }
  function linea(clase, d) { return '<path class="' + clase + '" fill="none" d="' + d + '"/>'; }

  function rueda(x, yFuera, ancho, trasera) {
    var R = 49, z = 49, sup = plano(yFuera), hondo = plano(yFuera + 7);
    var out = [], i, g, r0;
    out.push(pieza('m-goma', rodillo(x, z, R, yFuera, yFuera + ancho), 'rodado'));
    // Dibujo de la banda de rodamiento
    for (i = 1; i < 5; i++) out.push(linea('l-surco', arco(plano(yFuera + ancho * i / 5), x, z, R, -62, 74)));
    for (i = -58; i < 74; i += 7) {
      g = i * Math.PI / 180;
      out.push(linea('l-surco', trazo([
        proyectar(x + R * Math.cos(g), yFuera + 1, z + R * Math.sin(g)),
        proyectar(x + R * Math.cos(g + 0.05), yFuera + ancho * 0.5, z + R * Math.sin(g + 0.05)),
        proyectar(x + R * Math.cos(g), yFuera + ancho - 1, z + R * Math.sin(g))
      ], true)));
    }
    out.push(pieza('m-goma', arco(sup, x, z, R - 1), 'flanco'));
    out.push(linea('l-surco', arco(sup, x, z, 41)));
    out.push(linea('l-filo', arco(sup, x, z, 47, 40, 150)));
    // Llanta de acero
    out.push(pieza('m-acero', arco(sup, x, z, 31), 'llanta'));
    out.push(pieza('m-hueco', arco(hondo, x, z, 26.5), trasera ? 'copa' : ''));
    out.push(pieza('m-acero', arco(hondo, x, z, trasera ? 21 : 25), 'llanta'));
    for (i = 0; i < 10; i++) {
      g = (i * 36 + 12) * Math.PI / 180;
      out.push('<path class="m-hueco" d="' + arco(hondo, x + 19 * Math.cos(g), z + 19 * Math.sin(g), 2.9) + '"/>');
    }
    r0 = trasera ? hondo : plano(yFuera - 2);
    out.push(pieza('m-acero', arco(r0, x, z, 13), 'llanta'));
    for (i = 0; i < 10; i++) {
      g = i * 36 * Math.PI / 180;
      out.push('<path class="m-tuerca" d="' + arco(r0, x + 10.4 * Math.cos(g), z + 10.4 * Math.sin(g), 1.3) + '"/>');
    }
    out.push(pieza('m-acero', arco(plano(yFuera - 5), x, z, 6.5), 'llanta'));
    return out.join('');
  }

  function tanque(x0, x1, z, r) {
    // Cilindro acostado a lo largo del chasis: lateral visible + tapa delantera
    var y = -98, pts = [], tapa = [], i, g, p;
    for (i = 0; i < 40; i++) {
      g = i / 40 * 2 * Math.PI;
      p = proyectar(x1, y + r * Math.cos(g), z + r * Math.sin(g));
      tapa.push(p); pts.push(p);
      pts.push(proyectar(x0, y + r * Math.cos(g), z + r * Math.sin(g)));
    }
    return pieza('m-acero', trazo(envolvente(pts)), 'cilindro') + pieza('m-acero', trazo(tapa), 'copa') +
      [0.22, 0.78].map(function (t) {
        var x = x0 + (x1 - x0) * t, a = [], k;
        for (k = 0; k <= 16; k++) {
          g = (90 + k * 180 / 16) * Math.PI / 180;
          a.push(proyectar(x, y + (r + 0.6) * Math.cos(g), z + (r + 0.6) * Math.sin(g)));
        }
        return linea('l-fleje', trazo(a, true));
      }).join('');
  }

  function espejo(y, signo) {
    var x = -8;
    function cara(a, b) { return proyectar(x, y + signo * a, b); }
    return linea('l-tubo', trazo([proyectar(-30, signo * 110, 246), cara(8, 243), cara(8, 172), proyectar(-30, signo * 112, 168)], true)) +
      pieza('m-plastico', trazo(envolvente([
        cara(0, 238), cara(20, 238), cara(20, 192), cara(0, 192),
        proyectar(x - 9, y, 236), proyectar(x - 9, y, 194), proyectar(x - 9, y + signo * 20, 236), proyectar(x - 9, y + signo * 20, 194)
      ])), 'panel') +
      pieza('m-plastico', rect(cara, 1, 193, 19, 237, 5), 'luz') +
      pieza('m-plastico', rect(cara, 1, 172, 19, 189, 5), 'luz');
  }

  function butaca(y) {
    function s(a, b) { return proyectar(-78, a, b); }
    return pieza('m-interior', redondo(s, [[y - 23, 150], [y + 23, 150], [y + 19, 214], [y - 19, 214]], 8), 'panel') +
      pieza('m-interior', rect(s, y - 12, 217, y + 12, 236, 6), 'panel') +
      linea('l-cinto', trazo([s(y + 17, 212), s(y - 16, 156)], true));
  }

  function faro(signo) {
    function f(a, b) { return frente(signo * a, b); }
    return pieza('m-optica', redondo(f, [[62, 60], [108, 63], [110, 84], [66, 83]], 6), 'vidrio') +
      pieza('m-lente', arco(f, 78, 72, 7.6), 'lente') + pieza('m-foco', arco(f, 78, 72, 3.4)) +
      pieza('m-lente', arco(f, 94, 73, 5.8), 'lente') + pieza('m-foco', arco(f, 94, 73, 2.5)) +
      pieza('m-giro', rect(f, 102, 66, 107, 81, 2)) +
      linea('l-led', sobre(f, [[67, 81], [106, 82]], true));
  }

  function degradado(id, dir, paradas) {
    var xy = dir === 'v' ? 'x1="0" y1="0" x2="0" y2="1"' : dir === 'h' ? 'x1="0" y1="0" x2="1" y2="0"' : 'x1="0" y1="0" x2="1" y2="1"';
    var tipo = dir === 'r' ? 'radialGradient' : 'linearGradient';
    return '<' + tipo + ' id="at-' + id + '" ' + (dir === 'r' ? 'cx="0.5" cy="0.5" r="0.5"' : xy) + '>' +
      paradas.map(function (p) {
        return '<stop offset="' + p[0] + '" class="' + (p[1] < 0 ? 's-negro' : 's-luz') + '" stop-opacity="' + Math.abs(p[1]) + '"/>';
      }).join('') + '</' + tipo + '>';
  }

  /**
   * Vista 3/4 del Mercedes-Benz Atego furgón para la ficha de la unidad: metal
   * grafito y vidrio ahumado. Las zonas con "FALLA" se encienden en rojo.
   *
   * @param {Object} opts
   * @param {string} opts.dominio - Patente de la unidad, dibujada en el paragolpes
   * @param {Object} opts.activeZonesMap - Diccionario { zoneId: { index: 1, details: [...] } }
   */
  function renderDetailedAtego34SVG(opts) {
    var dominio = (opts && opts.dominio) ? String(opts.dominio).toUpperCase() : 'ATEGO';
    var activeMap = (opts && opts.activeZonesMap) || {};
    var EJE_DEL = -132, EJE_TRAS = -575;

    // Una zona puede tener varias capas: lo de atrás se dibuja antes que lo de adelante
    function zona(zoneId, partes) {
      return '<g class="atego-zone ' + (activeMap[zoneId] ? 'is-broken' : 'is-ok') + '" data-zone="' + zoneId + '">' + partes.join('') + '</g>';
    }

    // Pines numerados, en las mismas medidas del camión
    var pinCoords = {
      pala_hidraulica:    proyectar(-752, -122, 70),
      furgon_carga:       caja(-300, 285),
      frenos_fugas:       proyectar(-300, -112, 66),
      neumaticos_vigia:   proyectar(EJE_TRAS, -128, 49),
      cabina_exterior:    lado(-92, 150),
      interior_seguridad: frente(-20, 205),
      motor_fluidos:      frente(48, 128),
      patente_paragolpe:  frente(-50, 44),
      luces:              frente(-86, 72)
    };

    var pinsHtml = Object.keys(activeMap).map(function (zoneId) {
      var info = activeMap[zoneId], pt = pinCoords[zoneId];
      if (!pt || !info) return '';
      return '<g class="atego-callout-pin" data-zone="' + zoneId + '" transform="translate(' + n1(pt[0]) + ',' + n1(pt[1]) + ')">' +
          '<circle class="pin-pulse" r="23"/>' +
          '<circle class="pin-disco" r="16"/>' +
          '<text class="pin-numero" y="5.4" text-anchor="middle">' + info.index + '</text>' +
        '</g>';
    });

    var costuras = [], x, i;
    for (x = -251; x > -790; x -= 61) costuras.push(linea('l-junta', sobre(caja, [[x, 119], [x, 361]], true)) + linea('l-reflejo', sobre(caja, [[x + 1.6, 119], [x + 1.6, 361]], true)));

    var lamas = [];
    for (i = 0; i < 4; i++) {
      lamas.push(pieza('m-lama', redondo(frente, [[-66 + i * 3, 122 - i * 9.5], [66 - i * 3, 122 - i * 9.5], [66 - i * 3, 127.5 - i * 9.5], [-66 + i * 3, 127.5 - i * 9.5]], 2), 'lama'));
    }

    var cintas = [];
    for (x = -780; x < -240; x += 72) cintas.push('<path class="m-cinta" d="' + rect(caja, x, 112, x + 44, 116) + '"/>');

    function estrella(g, r) { return [Math.sin(g * Math.PI / 180) * r, 113 + Math.cos(g * Math.PI / 180) * r]; }
    var puntas = [];
    for (i = 0; i < 3; i++) puntas.push(estrella(i * 120, 12.6), estrella(i * 120 + 60, 2.6));

    var perfilCabina = [[-20, 40], [-20, 92], [-26.8, 160], [-59, 255], [-75, 274], [-84, 279], [-178, 280], [-182, 268]];
    var parabrisas = redondo(frente, [[-103, 163], [103, 163], [98, 252], [-98, 252]], 9);
    var pasarueda = [];
    for (i = 0; i <= 14; i++) pasarueda.push([EJE_DEL + 56 * Math.cos((i / 14 * 158 + 14) * Math.PI / 180), 47 + 56 * Math.sin((i / 14 * 158 + 14) * Math.PI / 180)]);
    // pasarueda va del frente hacia atrás; el contorno de la cabina lo recorre al revés
    var contornoLado = perfilCabina.slice(0, 8).concat([[-182, 100]], pasarueda.slice().reverse().filter(function (p) { return p[0] > -181; }), [[EJE_DEL + 58, 40]]);

    return [
      '<svg class="atego-34-svg" viewBox="60 228 900 566" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Diagnóstico técnico Mercedes-Benz Atego ' + escapeXml(dominio) + '">',
      '<defs>',
      degradado('panel', 'v', [[0, 0.14], [0.35, 0.04], [0.36, -0.02], [1, -0.42]]),
      degradado('caja', 'h', [[0, -0.5], [0.45, -0.12], [0.8, 0.08], [1, 0.16]]),
      degradado('cajav', 'v', [[0, 0.16], [0.18, 0.02], [0.6, -0.05], [1, -0.5]]),
      degradado('frente', 'h', [[0, 0.2], [0.12, 0.06], [0.5, 0.1], [1, -0.35]]),
      degradado('baja', 'v', [[0, -0.02], [1, -0.5]]),
      degradado('vidrio', 'd', [[0, 0.3], [0.3, 0.06], [0.31, 0.16], [0.46, 0.04], [0.47, -0.05], [1, -0.4]]),
      degradado('rodado', 'h', [[0, -0.6], [0.6, -0.1], [0.86, 0.12], [1, -0.4]]),
      degradado('flanco', 'v', [[0, 0.16], [0.4, 0.02], [1, -0.5]]),
      degradado('llanta', 'd', [[0, 0.5], [0.35, 0.08], [0.6, -0.25], [1, 0.12]]),
      degradado('copa', 'r', [[0, 0.05], [0.7, -0.2], [1, -0.55]]),
      degradado('cilindro', 'v', [[0, -0.1], [0.25, 0.4], [0.5, 0.02], [1, -0.6]]),
      degradado('lama', 'v', [[0, 0.32], [0.5, 0.02], [1, -0.4]]),
      degradado('luz', 'v', [[0, 0.16], [1, -0.2]]),
      degradado('lente', 'r', [[0, 0.55], [0.5, 0.1], [0.8, -0.3], [1, 0.4]]),
      '<radialGradient id="at-piso" cx="0.5" cy="0.5" r="0.5"><stop offset="0" class="s-negro" stop-opacity="0.75"/><stop offset="0.6" class="s-negro" stop-opacity="0.4"/><stop offset="1" class="s-negro" stop-opacity="0"/></radialGradient>',
      '<radialGradient id="at-estudio" cx="0.5" cy="0.5" r="0.5"><stop offset="0" class="s-estudio" stop-opacity="0.5"/><stop offset="0.55" class="s-estudio" stop-opacity="0.18"/><stop offset="1" class="s-estudio" stop-opacity="0"/></radialGradient>',
      '<clipPath id="at-parabrisas"><path d="' + parabrisas + '"/></clipPath>',
      '</defs>',

      // Luz de estudio detrás y sombra de apoyo
      '<ellipse class="m-fondo" cx="520" cy="440" rx="450" ry="290" fill="url(#at-estudio)"/>',
      '<ellipse class="m-fondo" cx="500" cy="706" rx="440" ry="66" fill="url(#at-piso)"/>',

      // Bajos y ruedas del lado opuesto
      pieza('m-chasis', trazo([proyectar(-20, -40, 92), proyectar(-795, -40, 96), proyectar(-795, -40, 66), proyectar(-20, -40, 62)])),
      zona('neumaticos_vigia', [
        pieza('m-goma', rodillo(EJE_TRAS, 49, 49, 70, 118), 'rodado'),
        pieza('m-goma', rodillo(EJE_DEL, 49, 49, 88, 116), 'rodado')
      ]),
      '<path class="m-tunel" d="' + trazo(envolvente([[-60, -114, 40], [-60, -114, 100], [-184, -114, 110], [-184, -114, 60], [-60, -40, 100], [-184, -40, 50]].map(function (p) { return proyectar(p[0], p[1], p[2]); }))) + '"/>',

      // Pala hidráulica plegada atrás
      zona('pala_hidraulica', [
        pieza('m-plastico', trazo([proyectar(-800, -118, 76), proyectar(-690, -118, 66), proyectar(-690, -118, 56), proyectar(-800, -118, 62)]), 'luz'),
        pieza('m-aluminio', trazo([proyectar(-801, -124, 364), proyectar(-812, -124, 364), proyectar(-812, -124, 60), proyectar(-801, -124, 60)]), 'baja'),
        linea('l-filo', trazo([proyectar(-801, -124, 364), proyectar(-801, -124, 60)], true)),
        linea('l-tubo', trazo([proyectar(-770, -119, 66), proyectar(-806, -119, 92)], true)),
        pieza('m-plastico', rect(plano(-121), -742, 74, -704, 101, 4), 'luz'),
        '<path class="m-testigo" d="' + arco(plano(-122), -732, 88, 3.2) + '"/>',
        '<path class="m-testigo" d="' + arco(plano(-122), -716, 88, 3.2) + '"/>'
      ]),

      // Rueda de auxilio, detrás de los calderines
      zona('neumaticos_vigia', [
        pieza('m-goma', trazo(envolvente([0, 1].reduce(function (l, k) {
          for (var j = 0; j < 24; j++) l.push(proyectar(-452 + 42 * Math.cos(j * Math.PI / 12), -68 + 42 * Math.sin(j * Math.PI / 12), 54 + k * 24));
          return l;
        }, []))), 'cilindro')
      ]),

      // Frenos: calderines de aire y cañería
      zona('frenos_fugas', [
        linea('l-cano', trazo([proyectar(-190, -112, 92), proyectar(-300, -112, 96), proyectar(-420, -112, 92), proyectar(-520, -112, 92)], true)),
        linea('l-cano', trazo([proyectar(-300, -112, 96), proyectar(-300, -112, 84)], true)),
        tanque(-392, -304, 66, 19),
        tanque(-292, -214, 66, 19),
        pieza('m-plastico', rect(plano(-119), -308, 78, -288, 98, 3), 'luz')
      ]),

      zona('neumaticos_vigia', [rueda(EJE_TRAS, -122, 50, true)]),
      zona('frenos_fugas', [linea('l-freno', arco(plano(-116), EJE_TRAS, 49, 23.6, 100, 215))]),

      // Furgón
      zona('furgon_carga', [
        pieza('m-caja', rect(caja, -800, 108, -190, 372), 'caja'),
        '<path class="m-sombra" fill="url(#at-cajav)" d="' + rect(caja, -800, 108, -190, 372) + '"/>',
        costuras.join(''),
        pieza('m-caja-frente', rect(cajaFrente, -125, 108, 125, 372), 'frente'),
        '<path class="m-sombra" fill="url(#at-cajav)" d="' + rect(cajaFrente, -125, 108, 125, 372) + '"/>',
        '<use href="#logoNini" class="m-logo" transform="' + apoyar(caja, -640, 298) + ' scale(0.16) translate(-1530 0)"/>',
        pieza('m-aluminio', rect(caja, -800, 362, -190, 372), 'lama'),
        pieza('m-aluminio', rect(cajaFrente, -125, 362, 125, 372), 'lama'),
        pieza('m-aluminio', rect(caja, -800, 106, -190, 119), 'lama'),
        pieza('m-aluminio', rect(caja, -800, 108, -793, 372), 'luz'),
        pieza('m-aluminio', rect(caja, -196, 108, -190, 372), 'luz'),
        linea('l-brillo', sobre(caja, [[-800, 372], [-190, 372]], true)),
        linea('l-brillo', trazo([caja(-190, 372), caja(-190, 108)], true)),
        linea('l-filo', trazo([cajaFrente(-125, 372), cajaFrente(125, 372)], true)),
        pieza('m-acero', rect(caja, -789, 196, -784, 236, 2), 'llanta')
      ]),
      // Defensa lateral
      pieza('m-chasis', rect(plano(-119), -505, 74, -412, 80, 2), 'lama'),
      pieza('m-chasis', rect(plano(-119), -505, 54, -412, 60, 2), 'lama'),

      // Rueda delantera: la cabina, con el pasarruedas calado, va por delante
      zona('neumaticos_vigia', [rueda(EJE_DEL, -112, 30, false)]),
      zona('frenos_fugas', [linea('l-freno', arco(plano(-106), EJE_DEL, 49, 27, 100, 215))]),

      // Cabina: lateral y frente
      zona('cabina_exterior', [
        pieza('m-chapa', sobre(lado, contornoLado), 'panel'),
        pieza('m-chapa', redondo(frente, [[-116, 92], [116, 92], [116, 270], [110, 279], [-110, 279], [-116, 270]], 5), 'frente'),
        '<path class="m-sombra" fill="url(#at-luz)" d="' + rect(frente, -116, 92, 116, 160) + '"/>',
        linea('l-brillo', sobre(frente, [[-116, 94], [-116, 266]], true)),
        // Guardabarros y estribos
        linea('l-guardabarros', arco(lado, EJE_DEL, 47, 58, 14, 150)),
        pieza('m-plastico', redondo(lado, [[-20, 34], [-22, 92], [-66, 92], [-75, 34]], 4), 'panel'),
        pieza('m-hueco', rect(lado, -66, 74, -28, 86, 3)), pieza('m-acero', rect(lado, -66, 72, -28, 75.5), 'lama'),
        pieza('m-hueco', rect(lado, -68, 48, -27, 62, 3)), pieza('m-acero', rect(lado, -68, 46, -27, 49.5), 'lama'),
        // Puerta, ventanilla y manija
        linea('l-junta', redondo(lado, [[-30, 96], [-36, 166], [-62, 252], [-70, 266], [-142, 268], [-142, 118], [-112, 112], [-78, 100]], 7)),
        linea('l-reflejo', sobre(lado, [[-34, 158], [-140, 158]], true)),
        pieza('m-vidrio', redondo(lado, [[-42, 172], [-66, 248], [-72, 256], [-134, 258], [-134, 168]], 7), 'vidrio'),
        linea('l-junta', sobre(lado, [[-60, 170], [-74, 254]], true)),
        pieza('m-plastico', rect(lado, -136, 146, -114, 152, 2.5), 'lama'),
        linea('l-junta', rect(lado, -176, 128, -150, 250, 5)),
        // Parabrisas ahumado
        pieza('m-plastico', redondo(frente, [[-108, 156], [108, 156], [103, 258], [-103, 258]], 10), 'luz'),
        pieza('m-vidrio', parabrisas)
      ]),

      '<g clip-path="url(#at-parabrisas)">',
      zona('interior_seguridad', [
        butaca(-48), butaca(52),
        pieza('m-interior', redondo(frente, [[-100, 165], [100, 165], [99, 180], [30, 183], [12, 177], [-99, 177]], 4), 'luz'),
        linea('l-volante', trazo([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23].map(function (k) {
          var g = k * Math.PI / 12;
          return proyectar(-52 + 7 * Math.sin(g), 52 + 21 * Math.cos(g), 184 + 13 * Math.sin(g));
        }))),
        pieza('m-interior', rect(frente, -90, 168, -81, 198, 3), 'cilindro'),
        '<path class="m-testigo" d="' + rect(frente, -90, 182, -81, 188) + '"/>',
        pieza('m-interior', rect(frente, -74, 170, -56, 185, 2), 'luz')
      ]),
      '</g>',

      zona('cabina_exterior', [
        '<path class="m-sombra" fill="url(#at-vidrio)" d="' + parabrisas + '"/>',
        linea('l-goma', sobre(frente, [[-70, 160], [-14, 176]], true)), linea('l-goma', sobre(frente, [[8, 160], [66, 176]], true)),
        // Visera
        pieza('m-plastico', redondo(function (y, z) { return proyectar(caida(256) + 9 - 14 * Math.pow(Math.abs(y) / 108, 4), y, z); }, [[-104, 250], [104, 250], [101, 265], [-101, 265]], 5), 'vidrio'),
        espejo(-122, -1), espejo(122, 1)
      ]),

      // Capot y parrilla
      zona('motor_fluidos', [
        pieza('m-chapa', redondo(frente, [[-100, 90], [100, 90], [104, 152], [-104, 152]], 9), 'luz'),
        linea('l-junta', redondo(frente, [[-100, 90], [100, 90], [104, 152], [-104, 152]], 9)),
        linea('l-brillo', sobre(frente, [[-96, 151], [96, 151]], true)),
        pieza('m-rejilla', redondo(frente, [[-62, 88], [62, 88], [73, 133], [-73, 133]], 7), 'baja'),
        lamas.join(''),
        '<path class="m-hueco" d="' + arco(frente, 0, 113, 17) + '"/>',
        pieza('m-cromo', sobre(frente, puntas), 'llanta'),
        linea('l-cromo', arco(frente, 0, 113, 14.6)),
        '<text class="m-letra" transform="' + apoyar(frente, 70, 139) + '" font-size="10" text-anchor="middle">Atego</text>'
      ]),

      zona('patente_paragolpe', [
        pieza('m-paragolpe', redondo(frente, [[-116, 26], [116, 26], [117, 90], [-117, 90]], 9), 'frente'),
        '<path class="m-sombra" fill="url(#at-baja)" d="' + redondo(frente, [[-116, 26], [116, 26], [117, 90], [-117, 90]], 9) + '"/>',
        linea('l-brillo', sobre(frente, [[-112, 88.5], [112, 88.5]], true)),
        pieza('m-rejilla', redondo(frente, [[-52, 58], [52, 58], [56, 82], [-56, 82]], 5), 'baja'),
        linea('l-junta', sobre(frente, [[-53, 66], [53, 66]], true)), linea('l-junta', sobre(frente, [[-54, 74], [54, 74]], true)),
        pieza('m-hueco', rect(frente, -100, 34, -66, 48, 5)), pieza('m-hueco', rect(frente, 66, 34, 100, 48, 5)),
        pieza('m-patente', rect(frente, -31, 37, 31, 54, 2.5), 'luz'),
        '<path class="m-patente-franja" d="' + rect(frente, -30, 50.6, 30, 53.4, 1) + '"/>',
        '<text class="m-patente-texto" transform="' + apoyar(frente, 0, 39.6) + '" font-size="12" text-anchor="middle">' + escapeXml(dominio) + '</text>'
      ]),

      zona('luces', [
        faro(-1), faro(1),
        pieza('m-giro', rect(lado, -40, 98, -28, 104, 2)),
        [-78, 78].map(function (y) { return pieza('m-giro', rect(frente, y - 8, 271, y + 8, 275, 1.5)); }).join(''),
        [-112, 112].map(function (y) { return pieza('m-giro', rect(cajaFrente, y - 6, 364, y + 6, 369, 1.5)); }).join(''),
        cintas.join(''),
        pieza('m-stop', rect(plano(-122), -799, 84, -788, 100, 2))
      ]),

      '<g class="atego-pins-layer">' + pinsHtml.join('') + '</g>',
      '</svg>'
    ].join('\n');
  }

  function escapeXml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  return {
    renderTopDownTruckSVG: renderTopDownTruckSVG,
    renderDetailedAtego34SVG: renderDetailedAtego34SVG
  };
})();
