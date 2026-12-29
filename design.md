# Design: Panel de Flota

Sistema visual único de los 4 módulos. **Estado: aprobado el 29/12/2026 y aplicado.** Este archivo manda: si una pantalla necesita algo distinto, se cambia acá primero.

## Sistema
- **Género:** modern-minimal, pantalla de trabajo (app screen).
- **Tema:** custom, "ficha técnica". El punto de partida es el boceto del camión que ya tiene el panel: papel frío, línea fina, tinta, y color solo donde hay un problema.
- **Firma:** el camión visto de arriba como mapa de estado. Es lo único que se pinta de lleno.
- **Regla madre:** lo que está bien se lee en gris o tinta; lo que hay que atender lleva color. El color nunca va solo: siempre lo acompaña un texto.

## Paleta
Contraste medido sobre blanco (AA pide 4.5 en texto y 3 en indicadores).

| Token | Valor | Uso | Contraste |
|---|---|---|---|
| `--paper` | `#F4F5F6` | Fondo de la aplicación, hover de filas | |
| `--surface` | `#FFFFFF` | Paneles, tablas, modales | |
| `--surface-2` | `#ECEEF0` | Hover de botones, chips neutros | |
| `--rule` / `--rule-2` | `#DCDFE3` / `#B9BFC6` | Divisiones / borde de botones | |
| `--ink` | `#15191E` | Texto, botón primario, segmento activo | 17.7 |
| `--ink-2` | `#434A53` | Texto secundario, "Al día" en listas | 9.0 |
| `--muted` | `#5D6570` | Etiquetas y metadatos | 5.9 |
| `--accent` / `--accent-wash` | `#1F4E8C` / `#E8EEF6` | Links, foco, selección, "En trámite" | 8.3 |

| Estado | Texto | Indicador | Fondo de chip | Contraste del texto |
|---|---|---|---|---|
| Vencido / falla | `--red #B4231A` | `--red-fill #CF3529` | `--red-wash #FBECEA` | 6.6 |
| Crítico (RTO, 15 días o menos) | `--orange #A8400A` | igual | `--orange-wash #FCEEE4` | 6.2 |
| Próximo | `--amber #865000` | `--amber-fill #C08410` | `--amber-wash #FBF2DF` | 6.6 |
| Al día | `--green #1E6A3C` | `--green-fill #3C8F5C` | `--green-wash #E9F3EC` | 6.6 |
| Sin datos | `--muted` | `--gray-fill #7F8791` | `--surface-2` | 5.9 |

`--gray-fill` es también el borde de campos, listas y segmentados: `--rule-2` no llega al 3:1 que piden los controles.

## Tipografía
- **IBM Plex Sans** 400 / 500 / 600 (Google Fonts, reemplaza a Inter). Respaldo sin internet: Segoe UI. La `I` tiene remates y no se confunde con `1` ni `l`, útil en patentes, chasis y pólizas.
- Una sola familia: se retira la monoespaciada. `tabular-nums` se define en `body` y en el `:host` de Siniestros, así alcanza a todos los números.
- Escala fija: 12 (metadatos) · 13 (tablas y controles) · 14 (texto) · 16 (títulos de sección) · 20 (título de vista, patente del modal) · 30 (KPI). Mínimo 12; solo Playa 130 baja a 11.5.
- Sin mayúsculas forzadas ni tracking. Los valores que vienen de la planilla (OK, FALLA) se muestran tal cual.

## Radios, espacio y elevación
- `--r-1: 4px` controles y chips · `--r-2: 6px` paneles y tarjetas · `--r-3: 8px` modales. Sin píldoras ni círculos en botones.
- Espaciado en múltiplos de 4. Controles de 34 a 36 px.
- Sin sombra en nada que esté apoyado: separa la línea de 1px. Solo flotan los modales, el drawer y el menú (`0 16px 40px rgba(21,25,30,.22)` como máximo).

## Jerarquía de botones
| Variante | Aspecto | Dónde |
|---|---|---|
| Primario | Fondo `--ink`, texto blanco | Uno por contexto: Nueva persona, Guardar, RTO aprobada, Sincronizar Drive |
| Secundario | Blanco, borde `--rule-2` | Actualizar, Google Sheet, Fuera de servicio, Editar |
| Ghost | Solo texto | Cancelar, Recargar lista, Marcar fuera de servicio |

La topbar del Panel queda sin primario: "Google Sheet" es configuración, no la acción del día.

## Componentes
- **KPIs:** una sola tira dividida por líneas. Activo: fondo `--accent-wash` y línea inferior de 3px.
- **Segmentados:** opciones con división de 1px; activa en `--ink`. En celular se desplazan de costado.
- **Tarjeta de camión:** boceto a la izquierda, datos a la derecha, borde izquierdo de 4px con el estado documental.
- **Playa 130:** tarjeta vertical compacta; modelo y base se ven al abrir la ficha.
- **Tablas:** encabezado en minúscula, líneas horizontales, números alineados, chip solo en la columna Estado.
- **Modal de camión:** documentos en columnas (documento, fecha, plazo) para recorrer vencimientos de arriba abajo.
- **Menú lateral:** panel blanco opaco pegado al borde. Activo con `--accent-wash`; badge rojo rectangular.
- **Siniestros:** los tokens se declaran una sola vez, en `:root` de `styles.css`; las variables CSS se heredan dentro del shadow DOM. `siniestros.css` no define colores propios.

## Movimiento
- `--t: 140ms`, `--ease: cubic-bezier(.2,0,0,1)`. Solo color, borde, opacidad y transform; nunca `transition: all`.
- **Botón:** baja 1px al presionar. **Tarjeta y fila:** cambian borde y fondo, no se levantan.
- **Foco:** contorno de 2px en `--accent`, separado 2px, aparece sin transición.
- **Modal, drawer y menú:** entran en 160ms con desenfoque de 2px en el fondo.
- **Copiar:** el dato muestra "Copiado ✓" 1,1 s. **Guardar:** el botón pasa por "Guardando…" y "Guardado ✓" sin cambiar de ancho.
- **SVG y lista:** `.has-focus` / `.is-focused` se conservan; se retira el resplandor y queda el cambio de tono.
- `prefers-reduced-motion: reduce` anula todas las animaciones.

## No cambia
IDs, `data-*`, claves de `localStorage`, atajos, datos, Modo Demo, `apps-script/*`, lógica de `truck-svgs.js` (solo sus colores), ES5/ES6 por archivo, sin build.
