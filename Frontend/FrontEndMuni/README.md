# Frontend de ProjectMuni

React 19, Vite 7 y Tailwind CSS 4. La instalación, las variables de entorno y el despliegue están en el [README principal](../../README.md).

```bash
npm ci
npm run dev      # http://localhost:5173 (postulantes) y /admin (personal municipal)
npm run lint
npm run build
```

## Estructura

| Carpeta | Contenido |
|---|---|
| `src/routes/MainMenu/` | Portal del postulante: concursos abiertos, Mis Postulaciones (Vigentes e Historial) y cuenta |
| `src/routes/Formulario2A/`, `Formulario2B/` | Formularios F-2.A y F-2.B, por pasos |
| `src/routes/Administrador/` | Panel municipal: concursos, postulaciones, revisión, Historial (`TabArchivo.jsx`), revisores, postulantes y analítica |
| `src/components/` | Componentes compartidos (campos de fecha, celular y archivo, marcas de obligatorio, `CronometroRevision.jsx` (el cronómetro de la revisión), plazo de subsanación y `DetalleFormulario.jsx`, la vista de las respuestas de un formulario que usan el postulante y el revisor) |
| `src/constants/` | Estados, espejo de `Backend/backend/estados.py`; listas cerradas (bancos CMF, entidades del decreto); y `camposFormularios.js`, con los nombres de pasos y campos del F-2.A y el F-2.B |
| `src/services/api.js` | Todas las llamadas a la API |

## Botones y pestañas

Los estilos están en `src/index.css` (`@layer components`). Usar estas clases y no colores sueltos:

| Clase | Uso |
|---|---|
| `btn btn-primario` | Acción principal |
| `btn btn-secundario` | Acción secundaria, volver, paginación |
| `btn btn-peligro` | Anular, borrar, declarar no admisible |
| `btn btn-exito` | Solo "Declarar admisible" |
| `btn btn-archivar` | Archivar (ámbar, destacado) |
| `btn btn-continuar` | "Continuar revisión" de una postulación ya abierta |
| `btn-enlace`, `btn-enlace-peligro` | Acciones con aspecto de enlace |
| `btn-grande`, `btn-chico` | Tamaños |
| `pestanas` + `pestana` / `pestana-activa` | Barras de pestañas y selectores como "Vigentes \| Historial" |

No agregar CSS por CDN: el Flowbite antiguo (Tailwind v3) pisaba estas clases y se quitó.
