/**
 * ============================================================================
 * CONFIGURACIÓN GLOBAL — PANEL DE FLOTA MERCEDES-BENZ ATEGO
 * ============================================================================
 * Para desplegar en GitHub Pages conectado permanentemente a Google Sheets:
 * 1. Publicá `apps-script/Code.gs` como Aplicación Web ("Cualquier persona").
 * 2. Pegá la URL terminada en `/exec` en `APPS_SCRIPT_URL` aquí abajo (o desde
 *    el botón "Conexión Sheets" dentro de la aplicación, que la guarda en localStorage).
 */
window.FLEET_CONFIG = {
  // URL del Google Apps Script publicado
  APPS_SCRIPT_URL: 'https://script.google.com/macros/s/AKfycbyluijEPY2S3lbQmTI8H7sVYD7O1VrpG-PpGisT04_hNYPVmA6W5OEt4hQscTB37QzN/exec',

  // ID del Google Sheet maestro vinculado
  SPREADSHEET_ID: '1-7_oVBWSjl-7opbcGPUUhook96CA1rXx7Qpl8Bm3s1g',

  // Título y metadatos del panel
  APP_TITLE: 'Flota Mercedes-Benz Atego',
  APP_SUBTITLE: 'Supervisión Documental y Diagnóstico Mecánico',

  // Parámetros por defecto (se sobreescriben dinámicamente con Resumen!F33, B104, F104/F119 y H104 al sincronizar)
  DEFAULT_DOC_ALERT_DAYS: 30,
  SERVICE_INTERVAL_KM: 15000,
  DEFAULT_SERVICE_ALERT_KM: 2000,
  DEFAULT_KM_CONTROL_ALERT_DAYS: 30,

  // Auto-actualización en segundo plano cuando hay URL conectada (en minutos, 0 = desactivado)
  AUTO_REFRESH_MINUTES: 5,

  // Si en el Google Sheet algunas unidades aún no tienen columna "Base", qué etiqueta usar por defecto
  UNASSIGNED_BASE_LABEL: 'Sin Base Asignada',

  // Mapeo opcional manual de Dominio -> "La Plata" | "Moreno" (se combina con lo leído del Sheet y localStorage)
  BASE_OVERRIDES: {
    // Ejemplo: 'AB123CD': 'La Plata',
  },

  // Catálogo exacto de Póliza + 14 Documentos y Habilitaciones (Fichas Pólizas cols K y M..Z)
  DOCUMENTS_SCHEMA: [
    { key: 'seguro',       label: 'Póliza de Seguro', shortLabel: 'Seguro',       col: 'K', category: 'Seguro' },
    { key: 'rto',          label: 'RTO (Revisión Técnica)', shortLabel: 'RTO',    col: 'M', category: 'Nacional / Provincial' },
    { key: 'senasa',       label: 'SENASA',           shortLabel: 'SENASA',       col: 'N', category: 'Bromatología / Sanidad' },
    { key: 'rptc',         label: 'R.P.T.C.',         shortLabel: 'R.P.T.C.',     col: 'O', category: 'Transporte Carga' },
    { key: 'sust_alim',    label: 'Sust. Alimenticias', shortLabel: 'Sust. Alim.', col: 'P', category: 'Bromatología / Sanidad' },
    { key: 'desinfeccion', label: 'Desinfección',     shortLabel: 'Desinfección', col: 'Q', category: 'Bromatología / Sanidad' },
    { key: 'berisso',      label: 'Hab. Berisso',     shortLabel: 'Berisso',      col: 'R', category: 'Municipal' },
    { key: 'canuelas',     label: 'Hab. Cañuelas',    shortLabel: 'Cañuelas',     col: 'S', category: 'Municipal' },
    { key: 'fcio_varela',  label: 'Hab. Fcio. Varela', shortLabel: 'Fcio. Varela', col: 'T', category: 'Municipal' },
    { key: 'guamini',      label: 'Hab. Guaminí',     shortLabel: 'Guaminí',      col: 'U', category: 'Municipal' },
    { key: 'rojas',        label: 'Hab. Rojas',       shortLabel: 'Rojas',        col: 'V', category: 'Municipal' },
    { key: 'san_vicente',  label: 'Hab. San Vicente', shortLabel: 'San Vicente',  col: 'W', category: 'Municipal' },
    { key: 'berazategui',  label: 'Hab. Berazategui', shortLabel: 'Berazategui',  col: 'X', category: 'Municipal' },
    { key: 'reba',         label: 'R.E.B.A.',         shortLabel: 'R.E.B.A.',     col: 'Y', category: 'Provincial' },
    { key: 'matafuegos',   label: 'Matafuegos',       shortLabel: 'Matafuegos',   col: 'Z', category: 'Seguridad' }
  ],

  // Definición de las 9 zonas interactivas del boceto técnico 3/4 Mercedes-Benz Atego
  MECHANICAL_ZONES: [
    {
      id: 'motor',
      name: 'Motor, Inyección, Aceite y Refrigeración',
      shortName: 'Motor / Refrigeración',
      critical: true,
      description: 'Bloque motor, inyectores, circuito de aceite, radiador e intercooler frontal.'
    },
    {
      id: 'tren_delantero',
      name: 'Tren Delantero y Dirección',
      shortName: 'Tren Delantero',
      critical: true,
      description: 'Eje directriz delantero, extremos, barra de dirección, alineación y bujes.'
    },
    {
      id: 'frenos_suspension',
      name: 'Frenos y Amortiguadores',
      shortName: 'Frenos / Suspensión',
      critical: true,
      description: 'Cintas, pastillas, campanas, pulmones de aire, compresor y amortiguadores.'
    },
    {
      id: 'luces',
      name: 'Luces y Ópticas',
      shortName: 'Luces y Ópticas',
      critical: false,
      description: 'Faros principales en paragolpes, giros, luces de gálibo superiores y posición.'
    },
    {
      id: 'cabina',
      name: 'Cabina, Espejos, Levantavidrios y Puertas',
      shortName: 'Cabina / Espejos',
      critical: false,
      description: 'Espejos retrovisores, parabrisas, levantavidrios, cerraduras, puertas y estribos.'
    },
    {
      id: 'transmision',
      name: 'Transmisión, Retenes y Diferencial',
      shortName: 'Diferencial / Retenes',
      critical: true,
      description: 'Eje trasero dual, núcleo diferencial, retenes de maza, palieres y cardán.'
    },
    {
      id: 'urea_electrico',
      name: 'Sistema Urea, Cableado y Sensor de Giro',
      shortName: 'Urea / Sist. Eléctrico',
      critical: false,
      description: 'Módulo Arla/Urea, ramal eléctrico de chasis, baterías y sensor de ángulo de giro.'
    },
    {
      id: 'patente_paragolpe',
      name: 'Paragolpes Frontal y Chapa Patente',
      shortName: 'Patente / Paragolpes',
      critical: false,
      description: 'Soporte portapatente frontal/trasero, chapa dominio y paragolpes delantero.'
    },
    {
      id: 'carroceria',
      name: 'Carrocería / Furgón y Otros Arreglos',
      shortName: 'Furgón / Carrocería',
      critical: false,
      description: 'Caja furgón paquetera/térmica, portones traseros, guardabarros y accesorios.'
    }
  ],

  // Los 16 rubros exactos de "Estado de Flota" (Cols K..Z) vinculados a su zona del camión y sus prefijos reales en Observaciones (Col AC)
  MAINTENANCE_RUBROS: [
    { key: 'servicio_mantenimiento', label: 'Servicio de Mantenimiento',  aliases: ['Service', 'Mantenimiento'],                 col: 'K', zone: 'motor',             weight: 18 },
    { key: 'luces_opticas',          label: 'Luces y Ópticas',            aliases: ['Luces', 'Ópticas', 'Opticas'],              col: 'L', zone: 'luces',             weight: 12 },
    { key: 'frenos',                 label: 'Frenos',                     aliases: ['Freno'],                                    col: 'M', zone: 'frenos_suspension', weight: 28 },
    { key: 'amortiguadores',         label: 'Amortiguadores',             aliases: ['Amortiguador', 'Suspensión'],               col: 'N', zone: 'frenos_suspension', weight: 18 },
    { key: 'motor_inyeccion',        label: 'Motor e Inyección',          aliases: ['Motor', 'Inyección', 'Inyeccion'],          col: 'O', zone: 'motor',             weight: 30 },
    { key: 'aceite',                 label: 'Aceite',                     aliases: ['Cambio de aceite'],                         col: 'P', zone: 'motor',             weight: 20 },
    { key: 'intercooler',            label: 'Intercooler',                aliases: ['Turbo'],                                    col: 'Q', zone: 'motor',             weight: 22 },
    { key: 'anulacion_urea',         label: 'Anulación de Urea',          aliases: ['Urea', 'AdBlue', 'Arla'],                   col: 'R', zone: 'urea_electrico',    weight: 14 },
    { key: 'espejos',                label: 'Espejos',                    aliases: ['Espejo'],                                   col: 'S', zone: 'cabina',            weight: 10 },
    { key: 'levantavidrios_puertas', label: 'Levantavidrios y Puertas',   aliases: ['Levantavidrios/Puertas', 'Levantavidrios', 'Puertas'], col: 'T', zone: 'cabina', weight: 12 },
    { key: 'retenes_diferencial',    label: 'Retenes y Diferencial',      aliases: ['Retenes', 'Diferencial'],                   col: 'U', zone: 'transmision',       weight: 26 },
    { key: 'tren_delantero',         label: 'Tren Delantero y Dirección', aliases: ['Tren delantero', 'Dirección', 'Direccion'], col: 'V', zone: 'tren_delantero',    weight: 28 },
    { key: 'refrigeracion',          label: 'Refrigeración',              aliases: ['Radiador'],                                 col: 'W', zone: 'motor',             weight: 26 },
    { key: 'cableado_suelto',        label: 'Control de Cableado Suelto', aliases: ['Cableado', 'Cableado suelto'],              col: 'X', zone: 'urea_electrico',    weight: 14 },
    { key: 'sensor_giro',            label: 'Sensor de Giro',             aliases: ['Sensor giro'],                              col: 'Y', zone: 'urea_electrico',    weight: 15 },
    { key: 'otros_arreglos',         label: 'Otros Arreglos',             aliases: ['Otros'],                                    col: 'Z', zone: 'carroceria',        weight: 12 }
  ],

  // Reglas de detección semántica sobre textos libres de Observaciones (Estado de Flota!AC y Fichas Pólizas!AD)
  OBSERVATION_KEYWORDS: [
    { zone: 'patente_paragolpe', label: 'Patente / Paragolpes', regex: /patente|dominio\s+rot|chap[ao]\s+patente|paragolpe/i },
    { zone: 'tren_delantero',    label: 'Tren Delantero y Dirección', regex: /tren\s+delantero|direcci[oó]n|extremo|alineaci[oó]n|punta\s+de\s+eje|caja\s+hidr[aá]ulica|buje\s+del/i },
    { zone: 'frenos_suspension', label: 'Frenos y Amortiguadores', regex: /freno|pastilla|cinta|campana|pulm[oó]n|amortiguador|el[aá]stico|suspensi[oó]n/i },
    { zone: 'motor',             label: 'Motor, Aceite y Refrigeración', regex: /motor|inyector|inyecci[oó]n|aceite|intercooler|turbo|radiador|refrigeraci[oó]n|agua|temperatura|manguera|correa|embrague/i },
    { zone: 'luces',             label: 'Luces y Ópticas', regex: /\bluz\b|luces|[oó]ptica|faro|farol|giro\s+del|giro\s+tras|baliza|posici[oó]n|foco|l[aá]mpara/i },
    { zone: 'cabina',            label: 'Cabina, Espejos y Puertas', regex: /espejo|parabrisas|levantavidrio|vidrio|puerta\s+(izq|der|acompa|chofer)|cerradura|manija|limpiaparabrisa|estribo|cabina/i },
    { zone: 'transmision',       label: 'Retenes y Diferencial', regex: /ret[eé]n|diferencial|card[aá]n|cruceta|palier|rulem[aá]n|eje\s+trasero|transmisi[oó]n/i },
    { zone: 'urea_electrico',    label: 'Urea, Cableado y Sensores', regex: /urea|adblue|arla|cableado|cable\s+suelto|sensor\s+de\s+giro|bater[ií]a|alternador|arranque|tablero/i },
    { zone: 'carroceria',        label: 'Furgón / Carrocería', regex: /furg[oó]n|port[oó]n|puerta\s+trasera|carrocer[ií]a|guardabarro|caja\s+t[eé]rmica|techo\s+furg/i }
  ]
};
