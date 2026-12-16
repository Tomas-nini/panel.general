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
 *    Boceto técnico vectorial 3/4 frontal-derecho calcado sobre las proporciones
 *    reales del Mercedes-Benz Atego furgón. Todo en blanco limpio con líneas
 *    técnicas y las 9 zonas de los 44 ítems mapeadas en capas que se iluminan
 *    en ROJO (#FF3B30) únicamente cuando presentan "FALLA" en la planilla.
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
      light:    { c1: '#FFE066', c2: '#FFCC00', stroke: '#2C2C2E', detail: '#7A5900', glass: '#FFF8DB' },
      medium:   { c1: '#FFB340', c2: '#FF9500', stroke: '#2C2C2E', detail: '#7A3E00', glass: '#FFF1DB' },
      high:     { c1: '#FF6961', c2: '#FF3B30', stroke: '#7A110B', detail: '#6E140E', glass: '#FFE5E3' },
      critical: { c1: '#FF453A', c2: '#FF2D20', stroke: '#690B05', detail: '#5C0A05', glass: '#FFDAD7' }
    };

    var pal = palette[severity] || palette.none;

    var totalH = 192;
    var fillH = pct > 0 ? Math.max(18, Math.round((totalH * pct) / 100)) : 0;

    var hasLightIssue = broken.indexOf('luces') !== -1;
    var hasTireOrBrakeIssue = broken.indexOf('neumaticos_vigia') !== -1 || broken.indexOf('frenos_fugas') !== -1;
    var hasPalaIssue = broken.indexOf('pala_hidraulica') !== -1;

    var wheelFill = hasTireOrBrakeIssue ? '#FF3B30' : '#3A3A3C';
    var headlampFill = hasLightIssue ? '#FF3B30' : '#F5F5F7';
    var headlampStroke = hasLightIssue ? '#B80D04' : '#636366';
    var rearTailStroke = hasPalaIssue ? '#FF3B30' : pal.stroke;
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

  /**
   * Genera el boceto técnico interactivo 3/4 del Mercedes-Benz Atego Furgón
   * para la columna izquierda del modal de detalle.
   * Todo en blanco limpio, pintando en ROJO (#FF3B30) únicamente las zonas con "FALLA".
   *
   * @param {Object} opts
   * @param {string} opts.dominio - Patente de la unidad para dibujarla en el paragolpes
   * @param {Object} opts.activeZonesMap - Diccionario { zoneId: { index: 1, details: [...] } }
   */
  function renderDetailedAtego34SVG(opts) {
    var dominio = (opts && opts.dominio) ? String(opts.dominio).toUpperCase() : 'ATEGO';
    var activeMap = (opts && opts.activeZonesMap) || {};

    function zClass(zoneId) {
      return activeMap[zoneId] ? 'atego-zone is-broken' : 'atego-zone is-ok';
    }

    function zAttrs(zoneId) {
      return 'class="' + zClass(zoneId) + '" data-zone="' + zoneId + '"';
    }

    // Coordenadas de los pines numerados para las 9 zonas sobre el boceto 3/4
    var pinCoords = {
      pala_hidraulica:    { x: 132, y: 652 },
      furgon_carga:       { x: 252, y: 425 },
      frenos_fugas:       { x: 338, y: 682 },
      neumaticos_vigia:   { x: 444, y: 768 },
      cabina_exterior:    { x: 476, y: 454 },
      interior_seguridad: { x: 672, y: 446 },
      motor_fluidos:      { x: 742, y: 616 },
      patente_paragolpe:  { x: 743, y: 734 },
      luces:              { x: 576, y: 708 }
    };

    var pinsHtml = [];
    Object.keys(activeMap).forEach(function (zoneId) {
      var info = activeMap[zoneId];
      var pt = pinCoords[zoneId];
      if (!pt || !info) return;
      pinsHtml.push(
        '<g class="atego-callout-pin" data-zone="' + zoneId + '" transform="translate(' + pt.x + ',' + pt.y + ')">' +
          '<circle class="pin-pulse" cx="0" cy="0" r="18" fill="rgba(255,59,48,0.25)" />' +
          '<circle cx="0" cy="0" r="12.5" fill="#FF3B30" stroke="#FFFFFF" stroke-width="2.2" />' +
          '<text x="0" y="4.2" text-anchor="middle" fill="#FFFFFF" font-size="11.5" font-weight="700" font-family="-apple-system, BlinkMacSystemFont, Inter, sans-serif">' + info.index + '</text>' +
        '</g>'
      );
    });

    return [
      '<svg class="atego-34-svg" viewBox="85 198 860 660" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Diagnóstico técnico Mercedes-Benz Atego ' + escapeXml(dominio) + '">',
      '  <defs>',
      '    <filter id="brokenGlow" x="-15%" y="-15%" width="130%" height="130%">',
      '      <feDropShadow dx="0" dy="2" stdDeviation="4" flood-color="#FF3B30" flood-opacity="0.28" />',
      '    </filter>',
      '    <radialGradient id="floorShadow" cx="50%" cy="50%" r="50%">',
      '      <stop offset="0%" stop-color="rgba(0,0,0,0.10)" />',
      '      <stop offset="70%" stop-color="rgba(0,0,0,0.04)" />',
      '      <stop offset="100%" stop-color="rgba(0,0,0,0)" />',
      '    </radialGradient>',
      '  </defs>',

      '  <!-- Sombra de apoyo sobre piso -->',
      '  <ellipse cx="515" cy="825" rx="390" ry="24" fill="url(#floorShadow)" />',

      '  <!-- ================================================================ -->',
      '  <!-- 1. PALA HIDRÁULICA TRASERA, LLAVE Y CONTROL DE COMANDO           -->',
      '  <!-- ================================================================ -->',
      '  <g ' + zAttrs('pala_hidraulica') + '>',
      '    <!-- Columna vertical y cilindro elevador de pala hidráulica -->',
      '    <polygon class="zone-detail-fill" points="98,324 106,321 106,604 98,601" />',
      '    <!-- Brazo hidráulico + plataforma plegada trasera -->',
      '    <line class="zone-outline" x1="112" y1="600" x2="124" y2="662" stroke-width="2.6" />',
      '    <line class="zone-outline" x1="148" y1="604" x2="156" y2="664" stroke-width="2.6" />',
      '    <polygon class="zone-surface" points="104,648 172,656 172,688 104,680" />',
      '    <line class="zone-seam" x1="112" y1="664" x2="164" y2="670" stroke-width="1.6" />',
      '    <!-- Caja lateral de llave y control de comando de pala -->',
      '    <rect class="zone-badge" x="150" y="612" width="24" height="22" rx="3" />',
      '    <circle class="zone-hub" cx="158" cy="623" r="3" />',
      '    <circle class="zone-hub" cx="167" cy="623" r="2.5" />',
      '  </g>',

      '  <!-- ================================================================ -->',
      '  <!-- 2. CAJA FURGÓN, CERRADURAS FURGÓN, FAJAS SUJECIÓN Y SEPARADOR    -->',
      '  <!-- ================================================================ -->',
      '  <g ' + zAttrs('furgon_carga') + '>',
      '    <!-- Panel lateral derecho del furgón -->',
      '    <polygon class="zone-surface" points="104,319 378,213 378,632 104,598" />',
      '    <!-- Frente superior del furgón detrás de cabina -->',
      '    <polygon class="zone-surface" points="378,213 746,237 746,362 516,340 416,352 406,630 378,632" />',
      '    <!-- Perfilería perimetral de aluminio -->',
      '    <polygon class="zone-detail-fill" points="104,319 378,213 746,237 746,247 378,224 104,328" />',
      '    <polygon class="zone-detail-fill" points="104,585 378,617 378,632 104,598" />',
      '    <line class="zone-seam" x1="378" y1="213" x2="378" y2="632" stroke-width="2.2" />',
      '    <!-- Riel interno proyectado de fajas de sujeción de carros y separador -->',
      '    <line class="zone-seam" x1="108" y1="458" x2="374" y2="418" stroke-dasharray="6 4" stroke-width="1.5" />',
      '    <!-- Costuras verticales de paneles remachados del furgón -->',
      '    <line class="zone-seam" x1="142" y1="305" x2="142" y2="590" stroke-dasharray="2 5" />',
      '    <line class="zone-seam" x1="186" y1="288" x2="186" y2="595" stroke-dasharray="2 5" />',
      '    <line class="zone-seam" x1="236" y1="269" x2="236" y2="601" stroke-dasharray="2 5" />',
      '    <line class="zone-seam" x1="292" y1="247" x2="292" y2="608" stroke-dasharray="2 5" />',
      '    <line class="zone-seam" x1="342" y1="227" x2="342" y2="613" stroke-dasharray="2 5" />',
      '    <line class="zone-seam" x1="462" y1="224" x2="462" y2="344" stroke-dasharray="2 5" />',
      '    <line class="zone-seam" x1="570" y1="231" x2="570" y2="342" stroke-dasharray="2 5" />',
      '    <line class="zone-seam" x1="672" y1="238" x2="672" y2="352" stroke-dasharray="2 5" />',
      '    <!-- Herraje / cerradura lateral-trasera de furgón -->',
      '    <rect class="zone-badge" x="110" y="472" width="8" height="44" rx="2" />',
      '    <!-- Contorno exterior furgón -->',
      '    <polygon class="zone-outline" fill="none" points="104,319 378,213 746,237 746,360 516,340 416,352 406,630 378,632 104,598" />',
      '  </g>',

      '  <!-- ================================================================ -->',
      '  <!-- 3. SISTEMA DE FRENOS Y FUGAS DE AIRE O LÍQUIDOS                  -->',
      '  <!-- ================================================================ -->',
      '  <g ' + zAttrs('frenos_fugas') + '>',
      '    <!-- Circuito neumático/hidráulico de chasis y calderín de aire/frenos -->',
      '    <line class="zone-harness" x1="232" y1="642" x2="442" y2="656" stroke-width="3.2" stroke-dasharray="6 3" />',
      '    <rect class="zone-surface" x="292" y="646" width="88" height="76" rx="14" />',
      '    <path class="zone-seam" fill="none" d="M318,646 L318,722 M354,646 L354,722" stroke-width="2" />',
      '    <!-- Válvula/depósito de presión de aire y líquido de frenos -->',
      '    <rect class="zone-badge" x="366" y="636" width="22" height="30" rx="4" />',
      '    <circle class="zone-hub" cx="308" cy="658" r="5.5" />',
      '    <!-- Pulmones y campanas de freno delantero y trasero -->',
      '    <path class="zone-shock" d="M446,646 L446,710" stroke-width="6" stroke-linecap="round" />',
      '    <path class="zone-brake-arc" fill="none" d="M417,716 A24,42 0 0,1 452,732" stroke-width="5.5" stroke-linecap="round" />',
      '    <path class="zone-shock" d="M225,638 L225,686" stroke-width="5.5" stroke-linecap="round" />',
      '    <path class="zone-brake-arc" fill="none" d="M202,688 A19,32 0 0,1 230,702" stroke-width="5" stroke-linecap="round" />',
      '  </g>',

      '  <!-- ================================================================ -->',
      '  <!-- 4. NEUMÁTICOS DEL/TRAS, VIGÍA, RUEDA DE AUXILIO Y CRIQUE/LLAVE   -->',
      '  <!-- ================================================================ -->',
      '  <g ' + zAttrs('neumaticos_vigia') + '>',
      '    <!-- Larguero soporte trasero -->',
      '    <polygon class="zone-detail-fill" points="172,612 288,625 288,648 172,638" />',
      '    <!-- Ruedas duales traseras -->',
      '    <ellipse class="zone-wheel-tire" cx="195" cy="716" rx="31" ry="67" />',
      '    <ellipse class="zone-wheel-tire" cx="222" cy="718" rx="37" ry="70" />',
      '    <ellipse class="zone-wheel-rim" cx="215" cy="718" rx="21" ry="44" />',
      '    <ellipse class="zone-seam" fill="none" cx="218" cy="718" rx="16" ry="34" />',
      '    <!-- Maza trasera + rotor Vigía -->',
      '    <ellipse class="zone-hub" cx="211" cy="718" rx="10" ry="18" />',
      '    <line class="zone-outline" x1="211" y1="674" x2="211" y2="718" stroke-width="1.8" />',
      '    <!-- Rueda de auxilio horizontal bajo chasis + porta crique/llave -->',
      '    <rect class="zone-surface" x="244" y="682" width="50" height="25" rx="7" />',
      '    <rect class="zone-badge" x="256" y="652" width="26" height="22" rx="3" />',

      '    <!-- Neumático delantero izquierdo (lado conductor) -->',
      '    <path class="zone-wheel-tire" d="M726,758 C728,818 824,818 828,754 Z" />',
      '    <path class="zone-wheel-rim" d="M748,758 C750,795 804,795 806,755 Z" />',
      '    <!-- Neumático delantero derecho principal + rotor calibrador Vigía -->',
      '    <ellipse class="zone-wheel-tire" cx="445" cy="752" rx="50" ry="88" />',
      '    <ellipse class="zone-seam" fill="none" cx="440" cy="752" rx="39" ry="74" />',
      '    <ellipse class="zone-wheel-rim" cx="434" cy="754" rx="27" ry="54" />',
      '    <ellipse class="zone-hub" cx="429" cy="754" rx="13" ry="25" />',
      '    <line class="zone-outline" x1="429" y1="698" x2="429" y2="754" stroke-width="2" />',
      '    <circle class="zone-detail-fill" cx="429" cy="722" r="2.3" />',
      '    <circle class="zone-detail-fill" cx="429" cy="786" r="2.3" />',
      '    <circle class="zone-detail-fill" cx="415" cy="736" r="2.3" />',
      '    <circle class="zone-detail-fill" cx="415" cy="772" r="2.3" />',
      '    <circle class="zone-detail-fill" cx="443" cy="736" r="2.3" />',
      '    <circle class="zone-detail-fill" cx="443" cy="772" r="2.3" />',
      '  </g>',

      '  <!-- ================================================================ -->',
      '  <!-- 5. CABINA EXTERIOR, PARABRISAS, LIMPIAPARABRISAS, ESPEJOS        -->',
      '  <!-- ================================================================ -->',
      '  <g ' + zAttrs('cabina_exterior') + '>',
      '    <!-- Estructura principal de la cabina -->',
      '    <path class="zone-surface" d="M416,352 C445,338 492,334 532,335 L836,352 C854,354 866,364 872,382 L896,518 L898,526 L538,524 L532,666 L516,742 L476,742 L472,664 C458,622 422,608 398,626 L406,492 Z" />',

      '    <!-- Guardabarros curvo de cabina y estribos de acceso -->',
      '    <path class="zone-detail-fill" d="M396,628 C428,602 468,622 480,676 L516,676 L516,744 L476,744 C470,678 442,630 396,644 Z" />',
      '    <line class="zone-outline" x1="478" y1="696" x2="514" y2="696" />',
      '    <line class="zone-outline" x1="478" y1="722" x2="514" y2="722" />',

      '    <!-- Puerta lateral, ventanilla y cerradura cabina -->',
      '    <path class="zone-seam" fill="none" d="M432,364 L518,358 L524,598 L426,594 Z" />',
      '    <polygon class="zone-glass" points="440,376 512,370 515,504 438,495" />',
      '    <rect class="zone-hub" x="424" y="560" width="22" height="13" rx="3" />',

      '    <!-- Parabrisas panorámico frontal + rejilla desempañador + limpiaparabrisas -->',
      '    <polygon class="zone-glass" points="530,362 866,382 888,518 538,516" />',
      '    <line class="zone-seam" x1="560" y1="510" x2="862" y2="511" stroke-dasharray="5 4" />',
      '    <path class="zone-outline" fill="none" d="M554,515 L662,496 M622,503 L698,524" stroke-width="2.2" />',
      '    <path class="zone-outline" fill="none" d="M716,515 L818,497 M782,503 L858,523" stroke-width="2.2" />',

      '    <!-- Antena de techo -->',
      '    <line class="zone-seam" x1="588" y1="336" x2="564" y2="282" stroke-width="1.4" />',

      '    <!-- Espejos retrovisores izquierdo y derecho + brazos tubulares -->',
      '    <path class="zone-outline" fill="none" d="M446,374 L424,380 L424,496 L508,504" stroke-width="2.8" />',
      '    <rect class="zone-hub" x="412" y="405" width="30" height="88" rx="6" />',
      '    <path class="zone-outline" fill="none" d="M868,388 L918,396 L922,502 L888,505" stroke-width="2.8" />',
      '    <rect class="zone-hub" x="902" y="418" width="22" height="78" rx="5" />',
      '  </g>',

      '  <!-- ================================================================ -->',
      '  <!-- 6. HABITÁCULO INTERIOR, TABLERO, BUTACAS, CINTURONES Y SEGURIDAD -->',
      '  <!-- ================================================================ -->',
      '  <g ' + zAttrs('interior_seguridad') + '>',
      '    <!-- Luz interior de techo cabina -->',
      '    <rect class="zone-badge" x="678" y="375" width="34" height="9" rx="3" />',
      '    <!-- Butaca acompañante + apoyacabezas + cinturón de seguridad -->',
      '    <path class="zone-interior" d="M578,498 L583,418 C583,408 625,408 627,418 L633,498 Z" />',
      '    <rect class="zone-interior" x="591" y="388" width="28" height="22" rx="5" />',
      '    <line class="zone-outline" x1="584" y1="416" x2="625" y2="494" stroke-width="1.8" />',
      '    <!-- Butaca conductor + apoyacabezas + cinturón de seguridad -->',
      '    <path class="zone-interior" d="M706,500 L711,430 C711,420 750,420 752,430 L756,500 Z" />',
      '    <rect class="zone-interior" x="718" y="402" width="26" height="20" rx="5" />',
      '    <line class="zone-outline" x1="749" y1="426" x2="712" y2="496" stroke-width="1.8" />',
      '    <!-- Tablero de instrumentos + Volante y Bocina -->',
      '    <path class="zone-detail-fill" d="M645,498 L835,500 L842,514 L640,513 Z" />',
      '    <ellipse class="zone-hub" cx="766" cy="487" rx="28" ry="9" />',
      '    <circle class="zone-badge" cx="766" cy="487" r="6" />',
      '    <!-- Kit de seguridad en cabina (Matafuegos / Botiquín / Conos) -->',
      '    <rect class="zone-badge" x="652" y="458" width="18" height="36" rx="4" />',
      '    <rect class="zone-detail-fill" x="674" y="472" width="22" height="22" rx="3" />',
      '  </g>',

      '  <!-- ================================================================ -->',
      '  <!-- 7. FLUIDOS BAJO CAPOT (ACEITE MOTOR, REFRIGERANTE, HIDRÁULICO)   -->',
      '  <!-- ================================================================ -->',
      '  <g ' + zAttrs('motor_fluidos') + '>',
      '    <!-- Capot frontal abatible con insignia ATEGO -->',
      '    <polygon class="zone-surface" points="538,522 896,522 898,595 548,595" />',
      '    <circle class="zone-seam" fill="none" cx="738" cy="544" r="5.5" />',
      '    <text x="854" y="574" text-anchor="end" fill="#636366" font-size="13" font-weight="700" letter-spacing="1.5" font-family="-apple-system, BlinkMacSystemFont, Inter, sans-serif">ATEGO</text>',

      '    <!-- Parrilla trapezoidal Mercedes-Benz Atego (radiador refrigerante + depósitos fluidos) -->',
      '    <polygon class="zone-grille" points="578,595 884,595 864,666 610,668" />',
      '    <line class="zone-grille-rib" x1="590" y1="616" x2="877" y2="616" stroke-width="2.5" />',
      '    <line class="zone-grille-rib" x1="600" y1="642" x2="870" y2="642" stroke-width="2.5" />',
      '    <path class="zone-surface" d="M548,595 L578,595 L610,668 L546,668 Z" />',
      '    <path class="zone-surface" d="M884,595 L898,595 L898,665 L864,666 Z" />',

      '    <!-- Estrella Mercedes-Benz central -->',
      '    <circle class="zone-star-ring" cx="742" cy="628" r="27" />',
      '    <circle class="zone-star-inner" cx="742" cy="628" r="23" />',
      '    <path class="zone-star-emblem" fill="none" stroke-width="2.6" stroke-linecap="round" d="M742,606 L742,628 M742,628 L723,640 M742,628 L761,640" />',

      '    <!-- Boca inferior del radiador / cárter de aceite -->',
      '    <polygon class="zone-grille" points="642,668 828,666 806,728 662,730" />',
      '  </g>',

      '  <!-- ================================================================ -->',
      '  <!-- 8. PARAGOLPES, PATENTES E INSIGNIA EMPRESA Y OTRAS               -->',
      '  <!-- ================================================================ -->',
      '  <g ' + zAttrs('patente_paragolpe') + '>',
      '    <!-- Placa insignia superior empresa en frente de furgón -->',
      '    <rect class="zone-badge" x="542" y="247" width="60" height="15" rx="2" />',
      '    <line class="zone-seam" x1="550" y1="254.5" x2="594" y2="254.5" stroke-width="1.6" />',

      '    <!-- Cuerpo envolvente del paragolpes delantero -->',
      '    <path class="zone-surface" d="M518,668 L642,668 L662,730 L806,728 L828,666 L904,665 L904,752 C852,762 630,768 522,766 Z" />',
      '    <polygon class="zone-grille" points="672,744 804,741 798,753 678,755" />',
      '    <path class="zone-seam" fill="none" d="M624,764 L644,734 L824,731 L842,758" />',

      '    <!-- Portapatente y Chapa Patente con el Dominio real de la unidad -->',
      '    <rect class="zone-plate-frame" x="698" y="684" width="90" height="30" rx="3.5" />',
      '    <rect class="zone-plate-top" x="700" y="686" width="86" height="6" rx="1.5" />',
      '    <text class="zone-plate-text" x="743" y="708" text-anchor="middle" font-size="13" font-weight="800" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">' + escapeXml(dominio) + '</text>',
      '  </g>',

      '  <!-- ================================================================ -->',
      '  <!-- 9. LUCES EXTERIORES, SEÑALIZADORES, BALIZAS Y CINTAS REFLECTANTES -->',
      '  <!-- ================================================================ -->',
      '  <g ' + zAttrs('luces') + '>',
      '    <!-- Óptica delantera derecha (bajas, altas, posición y giro) -->',
      '    <rect class="zone-lamp-housing" x="532" y="690" width="94" height="37" rx="8" />',
      '    <circle class="zone-lamp-lens" cx="564" cy="709" r="13.5" />',
      '    <circle class="zone-lamp-core" cx="564" cy="709" r="6" />',
      '    <circle class="zone-lamp-lens" cx="598" cy="710" r="9.5" />',
      '    <!-- Señalizador lateral en guardabarros cabina -->',
      '    <rect class="zone-lamp-marker" x="497" y="675" width="12" height="15" rx="3" />',

      '    <!-- Óptica delantera izquierda -->',
      '    <rect class="zone-lamp-housing" x="842" y="684" width="58" height="36" rx="8" />',
      '    <circle class="zone-lamp-lens" cx="863" cy="702" r="11.5" />',
      '    <circle class="zone-lamp-core" cx="863" cy="702" r="5" />',
      '    <circle class="zone-lamp-lens" cx="887" cy="701" r="8.5" />',

      '    <!-- Luces de alto y ancho (gálibo superior cabina y furgón) -->',
      '    <ellipse class="zone-lamp-marker" cx="496" cy="341" rx="7" ry="3.5" />',
      '    <rect class="zone-lamp-marker" x="392" y="216" width="12" height="5" rx="2" />',
      '    <rect class="zone-lamp-marker" x="702" y="236" width="12" height="5" rx="2" />',
      '    <!-- Faros traseros (freno / retroceso / baliza) y cintas reflectantes laterales -->',
      '    <rect class="zone-lamp-marker" x="108" y="601" width="14" height="7" rx="2" />',
      '    <rect class="zone-lamp-marker" x="148" y="592" width="22" height="4.5" rx="1" />',
      '    <rect class="zone-lamp-marker" x="210" y="600" width="22" height="4.5" rx="1" />',
      '    <rect class="zone-lamp-marker" x="276" y="608" width="22" height="4.5" rx="1" />',
      '    <rect class="zone-lamp-marker" x="342" y="616" width="22" height="4.5" rx="1" />',
      '  </g>',

      '  <!-- Pines numerados de diagnóstico sobre zonas en rojo -->',
      '  <g class="atego-pins-layer">',
      pinsHtml.join('\n'),
      '  </g>',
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
