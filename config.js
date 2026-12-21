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

  // ID del Google Sheet automático donde caen los formularios diarios de los conductores (pestaña "Checklists")
  CHECKLIST_FORM_SPREADSHEET_ID: '1UGvMd_SLmtNkALii9HODxHhrRebNHZPzOh56QGGT7hY',

  // Título y metadatos del panel
  APP_TITLE: 'Flota Mercedes-Benz Atego',
  APP_SUBTITLE: 'Supervisión Documental y Checklist Mecánico (OK / FALLA)',

  // Parámetros por defecto (se sobreescriben dinámicamente con Resumen!F33, B104, F104 y H104 al sincronizar)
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
    // Ejemplo: 'AA714WI': 'La Plata',
  },

  // Catálogo exacto de Póliza + 14 Documentos y Habilitaciones (Fichas Pólizas cols K y M..Z)
  DOCUMENTS_SCHEMA: [
    { key: 'seguro',       label: 'Póliza de Seguro',       shortLabel: 'Seguro',       col: 'K', category: 'Seguro' },
    { key: 'rto',          label: 'RTO (Revisión Técnica)', shortLabel: 'RTO',          col: 'M', category: 'Nacional / Provincial' },
    { key: 'senasa',       label: 'SENASA',                 shortLabel: 'SENASA',       col: 'N', category: 'Bromatología / Sanidad' },
    { key: 'rptc',         label: 'R.P.T.C.',               shortLabel: 'R.P.T.C.',     col: 'O', category: 'Transporte Carga' },
    { key: 'sust_alim',    label: 'Sust. Alimenticias',     shortLabel: 'Sust. Alim.',  col: 'P', category: 'Bromatología / Sanidad' },
    { key: 'desinfeccion', label: 'Desinfección',           shortLabel: 'Desinfección', col: 'Q', category: 'Bromatología / Sanidad' },
    { key: 'berisso',      label: 'Hab. Berisso',           shortLabel: 'Berisso',      col: 'R', category: 'Municipal' },
    { key: 'canuelas',     label: 'Hab. Cañuelas',          shortLabel: 'Cañuelas',     col: 'S', category: 'Municipal' },
    { key: 'fcio_varela',  label: 'Hab. Fcio. Varela',      shortLabel: 'Fcio. Varela', col: 'T', category: 'Municipal' },
    { key: 'guamini',      label: 'Hab. Guaminí',           shortLabel: 'Guaminí',      col: 'U', category: 'Municipal' },
    { key: 'rojas',        label: 'Hab. Rojas',             shortLabel: 'Rojas',        col: 'V', category: 'Municipal' },
    { key: 'san_vicente',  label: 'Hab. San Vicente',       shortLabel: 'San Vicente',  col: 'W', category: 'Municipal' },
    { key: 'berazategui',  label: 'Hab. Berazategui',       shortLabel: 'Berazategui',  col: 'X', category: 'Municipal' },
    { key: 'reba',         label: 'R.E.B.A.',               shortLabel: 'R.E.B.A.',     col: 'Y', category: 'Provincial' },
    { key: 'matafuegos',   label: 'Matafuegos (Venc.)',     shortLabel: 'Matafuegos',   col: 'Z', category: 'Seguridad' }
  ],

  // Definición de las 9 zonas interactivas del boceto técnico 3/4 Mercedes-Benz Atego
  // Cada uno de los 44 ítems del checklist diario ilumina su zona correspondiente en ROJO cuando tiene "FALLA".
  MECHANICAL_ZONES: [
    {
      id: 'frenos_fugas',
      name: 'Sistema de Frenos y Estanqueidad (Aire / Líquidos)',
      shortName: 'Frenos / Fugas',
      critical: true,
      description: 'Sistema de frenos, líquido de frenos y ausencia de fugas de aire o líquidos bajo chasis.'
    },
    {
      id: 'neumaticos_vigia',
      name: 'Neumáticos, Vigía, Rueda de Auxilio y Crique',
      shortName: 'Neumáticos / Vigía',
      critical: true,
      description: 'Cubiertas delanteras y traseras, calibrador Vigía, rueda de auxilio y crique con llave.'
    },
    {
      id: 'motor_fluidos',
      name: 'Fluidos Bajo Capot (Aceite, Refrigerante e Hidráulico)',
      shortName: 'Fluidos Motor',
      critical: true,
      description: 'Niveles operativos de aceite de motor, líquido refrigerante y líquido hidráulico.'
    },
    {
      id: 'patente_paragolpe',
      name: 'Paragolpes, Patentes e Insignias',
      shortName: 'Patentes / Paragolpes',
      critical: false,
      description: 'Chapas patentes, paragolpes e insignias identificatorias de empresa.'
    },
    {
      id: 'luces',
      name: 'Luces Exteriores, Señalización y Reflectivos',
      shortName: 'Luces y Señalización',
      critical: false,
      description: 'Posición, bajas, altas, giros, retroceso, freno, alto/ancho, balizas y cintas reflectantes.'
    },
    {
      id: 'cabina_exterior',
      name: 'Cabina Exterior, Parabrisas y Espejos',
      shortName: 'Cabina / Parabrisas',
      critical: false,
      description: 'Estructura cabina, espejos retrovisores, parabrisas, limpiaparabrisas, desempañador y cerraduras.'
    },
    {
      id: 'interior_seguridad',
      name: 'Habitáculo, Tablero y Elementos de Seguridad',
      shortName: 'Interior / Seguridad',
      critical: false,
      description: 'Butacas, cinturones, tablero, luz cabina, bocina, matafuegos, botiquín y conos reflectivos.'
    },
    {
      id: 'furgon_carga',
      name: 'Caja Furgón, Cerraduras y Sujeción de Carga',
      shortName: 'Furgón / Sujeción',
      critical: false,
      description: 'Estado general de furgón, cerraduras furgón, fajas de sujeción de carros, separador y limpieza.'
    },
    {
      id: 'pala_hidraulica',
      name: 'Pala Hidráulica Trasera y Comandos',
      shortName: 'Pala Hidráulica',
      critical: false,
      description: 'Plataforma hidráulica de carga trasera, llave de comandos y control de comando de pala.'
    }
  ],

  // Los 44 ítems exactos del Checklist Diario de Conductores (Valores en planilla: "OK" | "FALLA")
  // Ubicados en "Estado de Flota" columnas K..BB (44 columnas).
  CHECKLIST_ITEMS: [
    { key: 'sistema_frenos',          label: 'Sistema de Frenos',                col: 'K',  zone: 'frenos_fugas',       critical: true  },
    { key: 'fugas_aire_liquidos',     label: 'Fugas de Aire o Líquidos',         col: 'L',  zone: 'frenos_fugas',       critical: true  },
    { key: 'vigia',                   label: 'Vigía',                            col: 'M',  zone: 'neumaticos_vigia',   critical: false },
    { key: 'espejos_retrovisores',    label: 'Espejos Retrovisores',             col: 'N',  zone: 'cabina_exterior',    critical: false },
    { key: 'cabina',                  label: 'Cabina',                           col: 'O',  zone: 'cabina_exterior',    critical: false },
    { key: 'estado_furgon',           label: 'Estado Furgón',                    col: 'P',  zone: 'furgon_carga',       critical: false },
    { key: 'patentes',                label: 'Patentes',                         col: 'Q',  zone: 'patente_paragolpe',  critical: false },
    { key: 'neumaticos',              label: 'Neumáticos delanteros y traseros', col: 'R',  zone: 'neumaticos_vigia',   critical: true  },
    { key: 'crique_llave',            label: 'Crique y llave',                   col: 'S',  zone: 'neumaticos_vigia',   critical: false },
    { key: 'conos_reflectivos',       label: 'Conos reflectivos',                col: 'T',  zone: 'interior_seguridad', critical: false },
    { key: 'rueda_auxilio',           label: 'Rueda de auxilio',                 col: 'U',  zone: 'neumaticos_vigia',   critical: false },
    { key: 'parabrisas',              label: 'Parabrisas',                       col: 'V',  zone: 'cabina_exterior',    critical: true  },
    { key: 'cerraduras_cabina',       label: 'Cerraduras cabina',                col: 'W',  zone: 'cabina_exterior',    critical: false },
    { key: 'cerraduras_furgon',       label: 'Cerraduras furgón',                col: 'X',  zone: 'furgon_carga',       critical: false },
    { key: 'limpiaparabrisas',        label: 'Limpiaparabrisas',                 col: 'Y',  zone: 'cabina_exterior',    critical: false },
    { key: 'insignia_empresa',        label: 'Insignia empresa y otras',         col: 'Z',  zone: 'patente_paragolpe',  critical: false },
    { key: 'paragolpes',              label: 'Paragolpes',                       col: 'AA', zone: 'patente_paragolpe',  critical: false },
    { key: 'luces_posicion',          label: 'Luces de posición',                col: 'AB', zone: 'luces',              critical: false },
    { key: 'luces_bajas',             label: 'Luces bajas',                      col: 'AC', zone: 'luces',              critical: true  },
    { key: 'luces_altas',             label: 'Luces altas',                      col: 'AD', zone: 'luces',              critical: false },
    { key: 'senalizadores',           label: 'Señalizadores IZQ y DER',          col: 'AE', zone: 'luces',              critical: true  },
    { key: 'luces_retroceso',         label: 'Luces de retroceso',               col: 'AF', zone: 'luces',              critical: false },
    { key: 'luces_freno',             label: 'Luces de freno',                   col: 'AG', zone: 'luces',              critical: true  },
    { key: 'luces_alto_ancho',        label: 'Luces de alto y ancho',            col: 'AH', zone: 'luces',              critical: false },
    { key: 'cintas_reflectantes',     label: 'Cintas reflectantes',              col: 'AI', zone: 'luces',              critical: false },
    { key: 'balizas',                 label: 'Balizas',                          col: 'AJ', zone: 'luces',              critical: false },
    { key: 'luz_cabina',              label: 'Luz de cabina',                    col: 'AK', zone: 'interior_seguridad', critical: false },
    { key: 'luces_tablero',           label: 'Luces de tablero',                 col: 'AL', zone: 'interior_seguridad', critical: false },
    { key: 'butacas',                 label: 'Butacas',                          col: 'AM', zone: 'interior_seguridad', critical: false },
    { key: 'desempanador',            label: 'Desempañador parabrisas',          col: 'AN', zone: 'cabina_exterior',    critical: false },
    { key: 'cinturones_seguridad',    label: 'Cinturones de seguridad',          col: 'AO', zone: 'interior_seguridad', critical: true  },
    { key: 'matafuegos_chk',          label: 'Matafuegos',                       col: 'AP', zone: 'interior_seguridad', critical: false },
    { key: 'botiquin',                label: 'Botiquín',                         col: 'AQ', zone: 'interior_seguridad', critical: false },
    { key: 'bocina',                  label: 'Bocina',                           col: 'AR', zone: 'interior_seguridad', critical: false },
    { key: 'fajas_sujecion',          label: 'Fajas de sujeción de carros',      col: 'AS', zone: 'furgon_carga',       critical: false },
    { key: 'separador',               label: 'Separador',                        col: 'AT', zone: 'furgon_carga',       critical: false },
    { key: 'pala_hidraulica',         label: 'Pala hidráulica',                  col: 'AU', zone: 'pala_hidraulica',    critical: false },
    { key: 'llave_comandos_pala',     label: 'Llave de comandos de pala',        col: 'AV', zone: 'pala_hidraulica',    critical: false },
    { key: 'control_comando_pala',    label: 'Control de comando de pala',       col: 'AW', zone: 'pala_hidraulica',    critical: false },
    { key: 'liquido_refrigerante',    label: 'Líquido refrigerante',             col: 'AX', zone: 'motor_fluidos',      critical: true  },
    { key: 'liquido_hidraulico',      label: 'Líquido hidráulico',               col: 'AY', zone: 'motor_fluidos',      critical: true  },
    { key: 'liquido_frenos',          label: 'Líquido de frenos',                col: 'AZ', zone: 'frenos_fugas',       critical: true  },
    { key: 'aceite_motor',            label: 'Aceite de motor',                  col: 'BA', zone: 'motor_fluidos',      critical: true  },
    { key: 'cabina_y_furgon',         label: 'Cabina y furgón',                  col: 'BB', zone: 'furgon_carga',       critical: false }
  ]
};
