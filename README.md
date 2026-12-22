# Panel de Gestión Visual — Flota Mercedes-Benz Atego (~130 Unidades)

Aplicación web minimalista (SPA estática compatible 100% con **GitHub Pages**) para la supervisión documental y diagnóstico mecánico visual de ~136 camiones **Mercedes-Benz Atego**, conectada en tiempo real a un **Google Sheet** maestro.

---

## Estructura del Proyecto

```text
├── index.html          # Interfaz principal SPA estilo Apple Minimalista
├── styles.css          # Sistema visual (#F5F5F7, tarjetas blancas, bocetos SVG interactivos)
├── acceso.js          # Pide la clave de acceso y la agrega a cada pedido al servidor
├── config.js           # URL de Google Apps Script, catálogo de 14 habilitaciones y 16 rubros mecánicos
├── truck-svgs.js       # SVGs del Mercedes-Benz Atego (vista aérea para grilla y vista 3/4 para resumen)
├── demo-data.js        # Modo Demo realista (129 unidades Flota Principal + 7 Fletes BLANCO)
├── app.js              # Motor de fechas dinámico (new Date()), filtros por base y diagnóstico mecánico
├── .nojekyll           # Desactiva Jekyll en GitHub Pages para servir archivos estáticos directos
└── apps-script/
    ├── Acceso.gs       # Control de la clave de acceso
    └── Code.gs         # API Web App JSON para publicar en el Google Sheet maestro
```

---

## 1. Cómo conectar tu Google Sheet Maestro (2 minutos)

El panel lee las tres hojas exactas del libro maestro:
- **`Fichas Pólizas`**: Filas `3` a `131` (Flota principal), separador `"Fletes BLANCO"` (fila `132`) y unidades adicionales (`133` en adelante), incluyendo datos del vehículo (`A..H`), Póliza (`I..L`), las **14 habilitaciones** (`M..Z`) y observaciones (`AD`). Si agregás una columna **`Base`** (`La Plata` / `Moreno`) o una pestaña `Bases`, la detecta automáticamente.
- **`Estado de Flota`**: Vinculada por `Dominio` (`col A`), kilometraje y service cada `15.000 km` (`D..J`), los **16 rubros de mantenimiento** (`K..Z`) y `Observaciones` separadas por `|` (`AC`).
- **`Resumen`**: Ventana de alerta documental en días (`Resumen!F33`, por defecto `30`) y ventana de alerta de próximo service (`Resumen!F119`).

### Pasos en Google Sheets:
1. Abrí tu Google Sheet maestro y entrá a **Extensiones → Apps Script**.
2. Borrá el contenido inicial de `Code.gs` y pegá el código completo de [`apps-script/Code.gs`](apps-script/Code.gs).
   Creá también un archivo por cada `.gs` restante de `apps-script/`. Después elegí la función `generarClavePanel`, tocá **Ejecutar** y copiá la clave del registro. Sin clave, el servidor no entrega datos.
3. Hacé clic en **Implementar → Nueva implementación**.
4. Elegí tipo **Aplicación web** y configurá:
   - **Ejecutar como:** *Yo*
   - **Quién tiene acceso:** *Cualquier persona* (habilita lectura JSON directa con CORS desde GitHub Pages).
5. Copiá la URL generada (terminada en `/exec`).
6. Podés pegarla:
   - **Para todo el equipo en GitHub Pages:** en `config.js` dentro de `APPS_SCRIPT_URL: 'https://script.google.com/macros/s/.../exec'`.
   - **Desde el navegador:** haciendo clic en el botón **"Google Sheet"** arriba a la derecha del panel (se guarda en `localStorage`).

> Si todavía no pegaste ninguna URL, la aplicación inicia automáticamente en **Modo Demo** con 136 camiones Mercedes-Benz Atego realistas distribuidos entre **La Plata**, **Moreno** y **Fletes BLANCO**.

---

## 2. Cómo desplegar en GitHub Pages

1. Creá un repositorio en GitHub y subí todos los archivos de esta carpeta en la raíz de la rama `main`:
   ```bash
   git init
   git add .
   git commit -m "feat: panel visual flota Mercedes-Benz Atego"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/TU_REPOSITORIO.git
   git push -u origin main
   ```
2. En GitHub, abrí **Settings → Pages**.
3. En **Build and deployment → Source**, seleccioná **Deploy from a branch**, rama **`main`** y carpeta **`/ (root)`**, y guardá.
4. En menos de 1 minuto tu panel estará online en `https://TU_USUARIO.github.io/TU_REPOSITORIO/`.

---

## 3. Reglas Visuales del Panel

- **Grilla Principal (~130 camiones desde arriba):**
  - **Diferenciación por Base:** Filtro segmentado estilo Apple (**Todas**, **La Plata**, **Moreno**, **Fletes BLANCO**) y agrupación clara con contadores por base, más modo panorámico **"Playa 130"**.
  - **Barra lateral de Documentación:** **Rojo** (`#FF3B30`) si tiene ≥1 documento o póliza vencida; **Amarillo** (`#FFCC00`) si tiene vencimientos próximos dentro de los 30 días; **Verde** (`#34C759`) si está todo al día; **Gris** (`#8E8E93`) si está fuera de servicio o sin datos. Valores `"EN TRAMITE"` se muestran con etiqueta celeste y no penalizan como vencidos.
  - **Progresión de color en el camión (Estado Mecánico):** Boceto aéreo **100% blanco** cuando está impecable, pintándose progresivamente en **Ámbar → Naranja → Rojo** según nivel de service, cantidad de intervenciones o fallas críticas.
- **Modal Resumen de Unidad (2 Columnas):**
  - **Columna Izquierda:** Boceto técnico 3/4 del **Mercedes-Benz Atego** todo en blanco con **las partes rotas o intervenidas iluminadas en ROJO** + pines numerados interactivos + barra de Service cada `15.000 km` + explicación textual debajo.
  - **Columna Derecha:** Póliza de Seguro + las 14 habilitaciones en formato texto ordenadas por prioridad (**Vencidos → Próximos a vencer → En trámite → Al día → Sin dato**) + observaciones de la unidad.
