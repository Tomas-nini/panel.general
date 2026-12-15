/**
 * ============================================================================
 * GENERADOR DE DATOS DEMO REALISTAS (136 UNIDADES: 129 FLOTA + 7 FLETES BLANCO)
 * ============================================================================
 * Reproduce con fidelidad la estructura exacta del Google Sheet maestro:
 * - "Fichas Pólizas": Filas 3..131 (129 camiones), Fila 132 ("Fletes BLANCO"),
 *   Filas 133..139 (7 unidades adicionales).
 * - "Estado de Flota": Km, Service cada 15.000 km, 16 rubros K..Z y Observaciones con "|".
 * - "Resumen": Ventana de 30 días y alerta de service a 2.000 km.
 *
 * Todas las fechas se generan relativas a `new Date()` del navegador de forma
 * determinística para que el modo demostración luzca siempre vigente y realista.
 */

window.DemoFleetData = (function () {
  'use strict';

  function isoOffsetDays(baseDate, offsetDays) {
    var d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
    d.setDate(d.getDate() + offsetDays);
    var yyyy = d.getFullYear();
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    return yyyy + '-' + mm + '-' + dd;
  }

  // PRNG determinístico (Mulberry32) para que las 136 patentes y estados no cambien al refrescar
  function createRng(seed) {
    var t = seed >>> 0;
    return function () {
      t += 0x6D2B79F5;
      var r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildDemoPayload() {
    var today = new Date();
    var rng = createRng(20261215);

    var models = [
      { vehiculo: 'Mercedes-Benz Atego 1726', tipo: 'Furgón Térmico', years: [2019, 2020, 2021, 2022, 2023, 2024] },
      { vehiculo: 'Mercedes-Benz Atego 1721', tipo: 'Furgón Paquetero', years: [2017, 2018, 2019, 2020, 2021] },
      { vehiculo: 'Mercedes-Benz Atego 1729', tipo: 'Furgón Cargas Grales.', years: [2021, 2022, 2023, 2024, 2025] },
      { vehiculo: 'Mercedes-Benz Atego 1419', tipo: 'Furgón Distribución', years: [2016, 2017, 2018, 2019, 2020] }
    ];

    var tomadores = ['LOGÍSTICA CENTRAL S.A.', 'TRANSPORTE DEL SUR S.R.L.', 'DISTRIBUIDORA BONAERENSE S.A.'];
    var letras2 = ['AB', 'AC', 'AD', 'AE', 'AF', 'AG'];
    var letrasFin = ['CD', 'EF', 'GH', 'JK', 'LM', 'NP', 'QR', 'ST', 'UV', 'WX', 'YZ', 'BL', 'LP', 'MR'];
    var letrasViejas = ['NVO', 'OJR', 'PHT', 'ons', 'PKL', 'NTR', 'OMW', 'PBA'];

    // Casos destacados reales al inicio para inspección inmediata
    var curatedProfiles = [
      {
        dominio: 'AF 418 LP',
        base: 'La Plata',
        vehiculo: 'Mercedes-Benz Atego 1726',
        modelo: '2023',
        tipo: 'Furgón Térmico',
        docProfile: 'al_dia',
        mecProfile: 'optimo',
        obsDoc: 'Unidad titular ruta La Plata - CABA. Carpeta completa en cabina.'
      },
      {
        dominio: 'AD 792 MR',
        base: 'Moreno',
        vehiculo: 'Mercedes-Benz Atego 1721',
        modelo: '2020',
        tipo: 'Furgón Paquetero',
        docProfile: 'vencido_multiple',
        mecProfile: 'patente_y_tren',
        obsDoc: 'Patente rota + Service tren delantero. Turno RTO reprogramado.'
      },
      {
        dominio: 'AE 305 BL',
        base: 'La Plata',
        vehiculo: 'Mercedes-Benz Atego 1729',
        modelo: '2022',
        tipo: 'Furgón Térmico',
        docProfile: 'proximo_senasa_tramite',
        mecProfile: 'frenos_y_luces',
        obsDoc: 'Renovación SENASA ingresada por expediente digital.'
      },
      {
        dominio: 'AC 614 JK',
        base: 'Moreno',
        vehiculo: 'Mercedes-Benz Atego 1726',
        modelo: '2019',
        tipo: 'Furgón Distribución',
        docProfile: 'vencido_uno',
        mecProfile: 'critico_motor_dif',
        obsDoc: 'Prioridad taller Moreno: revisar pérdida diferencial y temperatura.'
      },
      {
        dominio: 'AG 110 ST',
        base: 'La Plata',
        vehiculo: 'Mercedes-Benz Atego 1729',
        modelo: '2024',
        tipo: 'Furgón Térmico',
        docProfile: 'al_dia',
        mecProfile: 'prox_service',
        obsDoc: 'Programar service preventivo de 15.000 km para fin de semana.'
      },
      {
        dominio: 'AB 948 NP',
        base: 'Moreno',
        vehiculo: 'Mercedes-Benz Atego 1419',
        modelo: '2018',
        tipo: 'Furgón Paquetero',
        docProfile: 'proximo',
        mecProfile: 'cabina_urea',
        obsDoc: 'Habilitación municipal Cañuelas y Matafuegos próximos a renovación.'
      }
    ];

    var faultTemplates = [
      {
        rubros: { frenos: 'PENDIENTE', luces_opticas: 'PENDIENTE' },
        obsMec: 'Frenos: Cambio de cintas y regulación pulmón eje trasero | Luces y Ópticas: Faro bajo delantero derecho quemado',
        obsDoc: ''
      },
      {
        rubros: { tren_delantero: 'REVISAR', amortiguadores: 'PENDIENTE' },
        obsMec: 'Tren Delantero y Dirección: Juego en extremo de dirección y alineación | Amortiguadores: Buje amortiguador delantero desgastado',
        obsDoc: ''
      },
      {
        rubros: { motor_inyeccion: 'REVISAR', refrigeracion: 'PENDIENTE', aceite: 'CONTROLAR' },
        obsMec: 'Motor e Inyección: Limpieza inyectores cilindro 2 y 4 | Refrigeración: Manguera inferior radiador transpirada | Aceite: Reposición 1.5L',
        obsDoc: ''
      },
      {
        rubros: { espejos: 'ROTO', levantavidrios_puertas: 'PENDIENTE' },
        obsMec: 'Espejos: Espejo gran angular lado acompañante rajado | Levantavidrios y Puertas: Máquina levantavidrios puerta chofer trabada',
        obsDoc: ''
      },
      {
        rubros: { retenes_diferencial: 'PENDIENTE' },
        obsMec: 'Retenes y Diferencial: Transpiración en retén de maza dual trasera izquierda',
        obsDoc: ''
      },
      {
        rubros: { anulacion_urea: 'REVISAR', cableado_suelto: 'PENDIENTE', sensor_giro: 'FALLA' },
        obsMec: 'Anulación de Urea: Revisar módulo emulador Arla | Control de Cableado Suelto: Precintar ramal chasis trasero | Sensor de Giro: Calibrar ángulo dirección',
        obsDoc: ''
      },
      {
        rubros: { intercooler: 'REVISAR', servicio_mantenimiento: 'PENDIENTE' },
        obsMec: 'Intercooler: Abrazadera manguera turbo floja | Servicio de Mantenimiento: Cambio filtros aire y combustible pendiente',
        obsDoc: ''
      },
      {
        rubros: { otros_arreglos: 'PENDIENTE', luces_opticas: 'REVISAR' },
        obsMec: 'Otros Arreglos: Burlete portón trasero furgón despegado | Luces y Ópticas: Luz de gálibo superior izquierda sin contacto',
        obsDoc: ''
      },
      {
        rubros: { tren_delantero: 'PENDIENTE' },
        obsMec: 'Tren Delantero y Dirección: Service tren delantero y engrase punta de eje',
        obsDoc: 'Patente rota + Service tren delantero'
      }
    ];

    var usedDominios = {};
    curatedProfiles.forEach(function (c) {
      usedDominios[c.dominio.replace(/\s+/g, '')] = true;
    });

    function nextUniqueDominio(index) {
      var attempt = 0;
      while (attempt < 500) {
        attempt++;
        var plate;
        if (index % 9 === 7) {
          var p3 = letrasViejas[Math.floor(rng() * letrasViejas.length)].toUpperCase();
          var n3 = String(100 + Math.floor(rng() * 899));
          plate = p3 + ' ' + n3;
        } else {
          var l1 = letras2[Math.floor(rng() * letras2.length)];
          var num = String(100 + Math.floor(rng() * 899));
          var l2 = letrasFin[Math.floor(rng() * letrasFin.length)];
          plate = l1 + ' ' + num + ' ' + l2;
        }
        var key = plate.replace(/\s+/g, '');
        if (!usedDominios[key]) {
          usedDominios[key] = true;
          return plate;
        }
      }
      return 'AF ' + String(100 + index) + ' ZZ';
    }

    var docKeys = [
      'seguro', 'rto', 'senasa', 'rptc', 'sust_alim', 'desinfeccion',
      'berisso', 'canuelas', 'fcio_varela', 'guamini', 'rojas',
      'san_vicente', 'berazategui', 'reba', 'matafuegos'
    ];

    // Las habilitaciones municipales suelen aplicar según zona de reparto
    var coreDocs = ['seguro', 'rto', 'senasa', 'rptc', 'sust_alim', 'desinfeccion', 'matafuegos', 'reba'];
    var muniLaPlata = ['berisso', 'fcio_varela', 'berazategui', 'san_vicente'];
    var muniMoreno = ['canuelas', 'rojas', 'guamini', 'san_vicente'];

    var units = [];
    var totalUnits = 136; // 129 Flota Principal (filas 3..131) + 7 Fletes BLANCO (filas 133..139)

    for (var i = 0; i < totalUnits; i++) {
      var esFleteBlanco = i >= 129;
      var sheetRowNumber = esFleteBlanco ? (i + 4) : (i + 3); // Fila 132 es el separador "Fletes BLANCO"

      var curated = i < curatedProfiles.length ? curatedProfiles[i] : null;
      var dominio = curated ? curated.dominio : nextUniqueDominio(i);
      var dominioKey = dominio.replace(/[^A-Z0-9]/g, '');

      // Distribución equilibrada entre La Plata (~68) y Moreno (~61), y Fletes BLANCO repartidos
      var base;
      if (curated) {
        base = curated.base;
      } else if (esFleteBlanco) {
        base = (i % 2 === 0) ? 'La Plata' : 'Moreno';
      } else {
        base = (i < 69) ? 'La Plata' : 'Moreno';
      }

      var mSpec = models[Math.floor(rng() * models.length)];
      var year = curated ? curated.modelo : String(mSpec.years[Math.floor(rng() * mSpec.years.length)]);
      var vehiculo = curated ? curated.vehiculo : mSpec.vehiculo;
      var tipo = curated ? curated.tipo : mSpec.tipo;

      // Documentos base vigentes (> 35 días)
      var documentos = {};
      var applicableMunis = base === 'La Plata' ? muniLaPlata : muniMoreno;

      docKeys.forEach(function (k) {
        var isCore = coreDocs.indexOf(k) !== -1;
        var isAppMuni = applicableMunis.indexOf(k) !== -1;
        if (isCore || (isAppMuni && rng() > 0.22)) {
          var futureDays = 42 + Math.floor(rng() * 270);
          documentos[k] = isoOffsetDays(today, futureDays);
        } else {
          documentos[k] = '';
        }
      });

      // Determinar perfil documental de la unidad
      var docRoll = rng();
      var docProfile = curated ? curated.docProfile : (
        i === 118 || i === 124 ? 'fuera_servicio' :
        docRoll < 0.16 ? 'vencido' :
        docRoll < 0.37 ? 'proximo' :
        docRoll < 0.44 ? 'tramite_al_dia' :
        'al_dia'
      );

      var estadoDocSheet = 'AL DÍA';
      var obsDoc = curated ? curated.obsDoc : '';

      if (docProfile === 'fuera_servicio') {
        estadoDocSheet = 'FUERA DE SERVICIO';
        obsDoc = 'Unidad detenida en playón por reparación mayor programada.';
      } else if (docProfile === 'vencido_multiple') {
        documentos.rto = isoOffsetDays(today, -19);
        documentos.desinfeccion = isoOffsetDays(today, -6);
        documentos.matafuegos = isoOffsetDays(today, 14);
        documentos.senasa = 'EN TRAMITE';
        estadoDocSheet = 'VENCIDO';
      } else if (docProfile === 'vencido_uno' || docProfile === 'vencido') {
        var expiredCandidates = ['rto', 'desinfeccion', 'matafuegos', 'sust_alim', base === 'La Plata' ? 'berisso' : 'canuelas'];
        var pick1 = expiredCandidates[Math.floor(rng() * expiredCandidates.length)];
        documentos[pick1] = isoOffsetDays(today, -(2 + Math.floor(rng() * 38)));
        if (rng() < 0.35) {
          var pick2 = expiredCandidates[Math.floor(rng() * expiredCandidates.length)];
          documentos[pick2] = isoOffsetDays(today, -(1 + Math.floor(rng() * 20)));
        }
        if (rng() < 0.30) {
          documentos.senasa = 'EN TRAMITE';
        }
        estadoDocSheet = 'VENCIDO';
      } else if (docProfile === 'proximo_senasa_tramite') {
        documentos.rto = isoOffsetDays(today, 11);
        documentos.desinfeccion = isoOffsetDays(today, 22);
        documentos.senasa = 'EN TRAMITE';
        estadoDocSheet = 'PRÓX. A VENCER';
      } else if (docProfile === 'proximo') {
        var proxCandidates = ['seguro', 'rto', 'desinfeccion', 'matafuegos', 'rptc', base === 'La Plata' ? 'fcio_varela' : 'rojas'];
        var p1 = proxCandidates[Math.floor(rng() * proxCandidates.length)];
        documentos[p1] = isoOffsetDays(today, 3 + Math.floor(rng() * 25));
        if (rng() < 0.4) {
          var p2 = proxCandidates[Math.floor(rng() * proxCandidates.length)];
          documentos[p2] = isoOffsetDays(today, 8 + Math.floor(rng() * 21));
        }
        estadoDocSheet = 'PRÓX. A VENCER';
      } else if (docProfile === 'tramite_al_dia') {
        documentos.senasa = 'EN TRAMITE';
        estadoDocSheet = 'AL DÍA';
      }

      // Kilometraje y Service cada 15.000 km
      var baseKm = (2026 - Number(year) + 1) * 46000 + Math.floor(rng() * 32000);
      var kmUltService = Math.floor(baseKm / 15000) * 15000;
      var proxServiceKm = kmUltService + 15000;
      var kmActual = kmUltService + 3200 + Math.floor(rng() * 8800); // Por defecto AL DÍA (faltan > 3000 km)

      var rubros = {};
      var obsMec = '';
      var estadoServiceSheet = 'AL DÍA';
      var estadoMant = 'ÓPTIMO';
      var cantArreglos = 0;

      var mecRoll = rng();
      var mecProfile = curated ? curated.mecProfile : (
        docProfile === 'fuera_servicio' ? 'fuera_servicio_mec' :
        mecRoll < 0.54 ? 'optimo' :
        mecRoll < 0.71 ? 'prox_service' :
        mecRoll < 0.85 ? 'falla_moderada' :
        'falla_critica'
      );

      if (mecProfile === 'optimo') {
        estadoServiceSheet = 'AL DÍA';
        estadoMant = 'SIN NOVEDADES';
      } else if (mecProfile === 'prox_service') {
        kmActual = proxServiceKm - (450 + Math.floor(rng() * 1450)); // Restan entre 450 y 1900 km
        estadoServiceSheet = 'PRÓX. SERVICE';
        estadoMant = 'SERVICE PRÓXIMO';
      } else if (mecProfile === 'patente_y_tren') {
        kmActual = proxServiceKm + 1420; // Service vencido además
        estadoServiceSheet = 'SERVICE VENCIDO';
        rubros = { servicio_mantenimiento: 'VENCIDO', tren_delantero: 'PENDIENTE' };
        obsMec = 'Servicio de Mantenimiento: Service 15.000 km excedido | Tren Delantero y Dirección: Cambio extremos dirección y alineación';
        cantArreglos = 2;
        estadoMant = 'REQUIERE INTERVENCIÓN';
      } else if (mecProfile === 'frenos_y_luces') {
        rubros = { frenos: 'PENDIENTE', luces_opticas: 'PENDIENTE' };
        obsMec = 'Frenos: Regulación y cambio cintas eje trasero | Luces y Ópticas: Óptica baja derecha y giro lateral sin funcionar';
        cantArreglos = 2;
        estadoMant = 'CON NOVEDADES';
      } else if (mecProfile === 'critico_motor_dif') {
        kmActual = proxServiceKm + 2650;
        estadoServiceSheet = 'SERVICE VENCIDO';
        rubros = {
          motor_inyeccion: 'CRÍTICO',
          refrigeracion: 'PENDIENTE',
          retenes_diferencial: 'PENDIENTE',
          frenos: 'REVISAR'
        };
        obsMec = 'Motor e Inyección: Falla inyector cilindro 3 | Refrigeración: Pérdida leve en depósito expansor | Retenes y Diferencial: Retén piñón diferencial transpirado | Frenos: Controlar desgaste campanas';
        cantArreglos = 4;
        estadoMant = 'URGENTE TALLER';
      } else if (mecProfile === 'cabina_urea') {
        kmActual = proxServiceKm - 1150;
        estadoServiceSheet = 'PRÓX. SERVICE';
        rubros = { espejos: 'ROTO', anulacion_urea: 'REVISAR' };
        obsMec = 'Espejos: Carcasa espejo retrovisor derecho fisurada | Anulación de Urea: Testigo Arla intermitente en tablero';
        cantArreglos = 2;
        estadoMant = 'CON NOVEDADES';
      } else if (mecProfile === 'falla_moderada') {
        var tplMod = faultTemplates[Math.floor(rng() * faultTemplates.length)];
        rubros = Object.assign({}, tplMod.rubros);
        obsMec = tplMod.obsMec;
        if (tplMod.obsDoc && !obsDoc) obsDoc = tplMod.obsDoc;
        cantArreglos = Object.keys(rubros).length;
        if (rng() < 0.35) {
          kmActual = proxServiceKm - (500 + Math.floor(rng() * 1300));
          estadoServiceSheet = 'PRÓX. SERVICE';
        }
        estadoMant = 'CON NOVEDADES';
      } else if (mecProfile === 'falla_critica' || mecProfile === 'fuera_servicio_mec') {
        var tplCrit1 = faultTemplates[Math.floor(rng() * 5)];
        var tplCrit2 = faultTemplates[5 + Math.floor(rng() * (faultTemplates.length - 5))];
        rubros = Object.assign({}, tplCrit1.rubros, tplCrit2.rubros);
        obsMec = tplCrit1.obsMec + ' | ' + tplCrit2.obsMec;
        if (rng() < 0.55) {
          kmActual = proxServiceKm + (600 + Math.floor(rng() * 2800));
          estadoServiceSheet = 'SERVICE VENCIDO';
          rubros.servicio_mantenimiento = 'VENCIDO';
        }
        cantArreglos = Object.keys(rubros).length;
        estadoMant = 'URGENTE TALLER';
      }

      var kmRestantes = proxServiceKm - kmActual;

      units.push({
        rowNumber: sheetRowNumber,
        dominio: dominio,
        dominioKey: dominioKey,
        vehiculo: vehiculo,
        modelo: year,
        nroMotor: '924.988-U-0' + String(812300 + i * 73),
        chasis: '9BM958154' + year.slice(-2) + 'B' + String(140200 + i * 41),
        tipo: tipo,
        uso: esFleteBlanco ? 'Transporte Terceros / Flete' : 'Transporte Sust. Alimenticias',
        telefono: '+54 9 11 ' + String(4100 + ((i * 37) % 5800)) + '-' + String(1000 + ((i * 91) % 8900)),
        seguro: {
          ref: 'REF-' + String(101 + i).padStart(3, '0'),
          nroPoliza: '04-' + String(7820100 + i * 19),
          vencimiento: documentos.seguro,
          tomador: esFleteBlanco ? 'FLETES BLANCO HNOS.' : tomadores[i % tomadores.length]
        },
        documentos: documentos,
        controlSheet: {
          docsVencidos: null,
          proxAVencer: null,
          estadoDocumentacion: estadoDocSheet
        },
        observacionesDoc: obsDoc,
        base: base,
        esFleteBlanco: esFleteBlanco,
        grupo: esFleteBlanco ? 'Fletes BLANCO' : 'Flota Principal',
        mecanica: {
          hasData: true,
          base: base,
          kmActual: kmActual,
          fechaUltControl: isoOffsetDays(today, -(1 + (i % 19))),
          kmUltService: kmUltService,
          proxServiceKm: proxServiceKm,
          kmRestantesService: kmRestantes,
          estadoServiceSheet: estadoServiceSheet,
          rubros: rubros,
          cantArreglos: cantArreglos,
          estadoMantenimiento: estadoMant,
          observacionesMec: obsMec
        }
      });
    }

    return {
      ok: true,
      isDemo: true,
      generatedAt: new Date().toISOString(),
      spreadsheetName: 'Modo Demostración (Estructura Maestro Flota Atego)',
      params: {
        docAlertDays: 30,
        serviceIntervalKm: 15000,
        serviceAlertKm: 2000
      },
      counts: {
        total: units.length,
        flotaPrincipal: 129,
        fletesBlanco: 7
      },
      units: units
    };
  }

  return {
    buildDemoPayload: buildDemoPayload
  };
})();
