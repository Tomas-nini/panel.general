# Design: Flota (NINI S.A.)

Sistema visual único de los 4 módulos. **Estado: aprobado el 29/12/2026 y aplicado.** Este archivo manda: si una pantalla necesita algo distinto, se cambia acá primero. Reemplaza por completo a la "ficha técnica" anterior.

## Dirección
Dark Liquid Glass sobre la foto real de la flota. Vidrio oscuro, bordes finos con un brillo arriba, formas redondeadas y mucho aire. Lo que está bien se lee en blanco o gris; el color aparece solo donde hay algo para atender y siempre va acompañado de un texto.

## Fondo
| Token | Valor |
|---|---|
| `--bg` | `#0B0D12` |
| `--bg-limpio` | `#0B0D12` con tres gradientes radiales gris azulado, del 10% al 18% |
| `--overlay` | `rgba(10, 12, 16, 0.75)` |
| `--glass-nav` (barra superior) | `rgba(14, 16, 21, 0.75)` |
| Foto (solo Panel de Flota) | `assets/fondo-flota.webp`, `center / cover`, desenfoque de 3px |

**La foto es exclusiva del Panel de Flota.** Conductores, Control RTO y Siniestros usan `--bg-limpio`. `sidebar.js` pone `view-panel`, `view-conductores`, `view-rto` o `view-siniestros` en `body`; Siniestros repite el fondo liso en `:host::before`.

La foto queda quieta al desplazar. Va en una capa fija (`body::after` con `position: fixed`) y no con `background-attachment: fixed`: se ve igual, pero no se repinta en cada cuadro y funciona en iPhone, donde la otra forma falla.

## Vidrio
| Token | Valor | Uso |
|---|---|---|
| `--glass` | `rgba(22, 24, 29, 0.58)` | KPIs, controles, tablas, barra superior |
| `--glass-base` | `rgba(22, 24, 29, 0.66)` | Contenedor de cada base |
| `--glass-heavy` | `rgba(22, 24, 29, 0.72)` | Avisos y KPI seleccionado |
| `--glass-modal` | `rgba(20, 22, 27, 0.82)` | Modales, panel lateral de Siniestros, menú de celular |
| `--glass-border` | `rgba(255, 255, 255, 0.12)` | Borde de 1px |
| `--glass-shine` | `inset 0 1px 0 rgba(255, 255, 255, 0.14)` | Brillo superior |
| `--fill-1` / `-2` / `-3` | blanco al 5% / 8% / 12% | Tarjetas y campos / botones / pestaña activa |

**Desenfoque:** 20px en superficies, 24px en la barra superior, 28px en modales, siempre con `saturate(160%)` y prefijo `-webkit-`.

### Rendimiento con 136 camiones
Las tarjetas y el contenedor de cada base **no** usan `backdrop-filter`. Son translúcidas sobre la foto, que ya viene desenfocada. Tiempo por cuadro al desplazar 136 camiones a 1440 × 900 (mediana y percentil 95), en un equipo sin placa de video:

| Variante | Estándar | Playa 130 |
|---|---|---|
| Vidrio en cada tarjeta | 67 / 100 ms | 83 / 150 ms |
| Un vidrio por base | 83 / 117 ms | 83 / 100 ms |
| **Elegida: vidrio solo en barra, KPIs y controles** | **17 / 17 ms** | **17 / 17 ms** |

17 ms equivale a 60 cuadros por segundo. No hace falta `will-change`.

## Texto
| Token | Valor | Uso |
|---|---|---|
| `--ink` | `#F5F7FA` | Títulos, patentes, datos clave |
| `--ink-2` | blanco al 65% | Secundarios: etiquetas, encabezados de tabla, íconos y texto de ayuda de los campos |
| `--muted` | blanco al 40% | Metadatos: notas de los KPIs, modelo y año, conteos, columna de origen |
| `--on-ink` | `#0B0D12` | Texto sobre botón blanco |

**Contraste:** todo el texto en `--ink`, `--ink-2` y colores de estado supera el mínimo AA de 4.5. `--muted` queda entre 3.0 y 4.4 según la zona de la foto: es una decisión expresa de diseño. Por eso no se usa en nada que haya que leer para operar.

## Estados
Pastilla con fondo al 14%, borde al 28% y texto luminoso.

| Estado | Texto | Indicador (base del 14% y 28%) |
|---|---|---|
| Vencido / falla | `#FF9A91` | `#FF6B60` |
| Crítico (RTO, 15 días o menos) | `#FFAE70` | `#FF9A4D` |
| Próximo | `#FFCF70` | `#F5B83D` |
| Al día | `#7EE8AB` | `#45C97F` |
| En trámite, links y foco | `#8CCBFF` | `#7CC7FF` |
| Sin datos | `--muted` | blanco al 40% (también borde de campos) |

## Tipografía
- **Inter** 400 / 500 / 600 / 700. Respaldo sin internet: Segoe UI.
- `tabular-nums` en patentes, km, DNI, teléfonos y fechas.
- Escala: 12 metadatos, 13 tablas y controles, 14 texto, 16 sección, 20 título de vista, 30 KPI.
- Sin mayúsculas forzadas ni espaciado entre letras.

## Formas
| Elemento | Radio |
|---|---|
| Modales, contenedor de base, menú de celular | 24px |
| Controles y tablas | 20px |
| Tarjetas de camión y KPIs | 18px (14px en Playa 130) |
| Fotos y miniaturas de siniestros | 12px (nunca 9999px: recorta la imagen) |
| Botones, chips, buscador, pestañas, campos | 9999px |

Sombras: `0 12px 32px` al 18% en superficies y `0 30px 80px` al 50% en modales.

## Barra superior
Pastilla flotante, fija a 12px del borde, siempre visible en los 4 módulos. Reemplaza al menú lateral.

```
[ logo NINI | Flota ]  [ Panel de Flota · Conductores · Siniestros · Control RTO (10) ]      [ Buscar camión ] [ estado ] [ F.S. 0 ] [ actualizar ] [ conexión ] [ ver intro ]
```

- **Izquierda:** logo oficial de NINI (cuadrados, arco y letras de `logo_nini.svg`, sin el agregado navideño ni "mayorista") en blanco `#F5F7FA` y plata `#C3C9D1`, y el nombre Flota.
- **Módulos:** solo texto. El activo lleva pastilla de vidrio (blanco al 12%). Las alertas de Siniestros y Control RTO van en un número rojo suave.
- **Derecha:** buscador, estado (Modo Demo o conectado), fuera de servicio, actualizar y conexión. El buscador y "fuera de servicio" se ven solo en Panel de Flota, porque los otros módulos tienen su propio buscador.
- **Hasta 1000px de ancho:** los módulos pasan a un menú desplegable de vidrio. En celular el buscador baja a una segunda línea.
- **No cambia:** ruteo por hash, `data-view`, IDs de vistas (`sideNav`, `sideHotzone`, contadores) ni la navegación de `sidebar.js`. `#sideHotzone` ahora es el botón que abre y cierra el menú en pantallas chicas.
- La hora de sincronización pasa a una línea arriba de los KPIs.

## Intro
- Dos formas de verla: con scroll (o arrastre en celular) se recorre a mano; con Enter, Espacio, "Ingresar" o un clic en el camión se reproduce sola y completa (1,5 s más el cruce). Mover el mouse no hace nada. Termina en el furgón en negro y pasa al Panel.
- 73 cuadros WebP de 1920 × 1080 en `assets/intro-frames/` (4,7 MB), ampliados con Real-ESRGAN (`realesr-animevideov3`) desde el video de 784 × 512.
- Logo y nombre arriba a la izquierda, "Saltar" arriba a la derecha, indicación e "Ingresar" abajo, barra de 2px. Ningún botón blanco: el protagonista es el camión.
- Avance amortiguado (5 por segundo, igual a 0.08 por cuadro a 60 cuadros). Cruce final de 420ms con escala 1.04.
- Una vez por sesión; el logo y el botón de la derecha de la barra la repiten (en celular, solo el logo). Con movimiento reducido no aparece.

## Módulos
- **Panel:** 5 KPIs de vidrio que se elevan 2px. Base y densidad en segmentados tipo pastilla. Al pasar sobre un camión se ilumina el borde superior y la tarjeta sube 2px. El dibujo del camión sube el brillo de rojos y ruedas para leerse sobre oscuro; no cambian sus zonas ni el cruce con la lista.
- **Ficha del camión:** vidrio de 28px. El Atego 3/4 es de metal grafito y vidrio ahumado, con volumen y luz de estudio (`--at-*`). Nada blanco. Una zona con falla pasa a metal rojo con filo `#FF3333`, halo `drop-shadow(0 0 8px rgba(255, 51, 51, 0.6))` y pulsación suave (`--falla*`), con pin numerado. En la grilla, el camión visto desde arriba sigue claro para leerse en chico.
- **Conductores y Control RTO:** filas translúcidas de 48px, separadas por una línea al 5%, sin grilla vertical.
- **Siniestros:** las mismas variables, copiadas con igual nombre y valor dentro de `:host`. Su encabezado propio queda como título de la vista.

## Interacción
- `180ms cubic-bezier(0.22, 1, 0.36, 1)`; modales 220ms. Clic: `scale(0.98)`.
- Un solo botón blanco (`#FFFFFF`, texto `#0B0D12`) por pantalla o ventana. El resto, vidrio.
- Foco visible celeste al instante.
- Con `prefers-reduced-motion: reduce` no hay desplazamientos ni escalas.
- Se conservan "Copiado ✓", "Guardando…" y "Guardado ✓".

## Lo que no se toca
`apps-script/*`, planillas y contratos JSON. IDs, `data-*`, `localStorage`, atajos, Modo Demo y `file://`. ES5 en `app.js`, `rto.js`, `conductores.js`, `sidebar.js` y `truck-svgs.js`.
