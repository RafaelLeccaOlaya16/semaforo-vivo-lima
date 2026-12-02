# SemáforoVivo Lima

Semáforo inteligente · Hackathon UNMSM · Smart Mobility.

Prototipo navegable de una plataforma municipal de movilidad. Funciona sin instalar nada: abre `index.html` en el navegador (o publícalo con GitHub Pages).

| Página | Qué hace |
| --- | --- |
| `login.html` | Ingreso y registro con correo. Escena animada de un cruce que se adapta a la cola. Rol: Inspector o Administrador. |
| `index.html` | Dashboard municipal: encabezado con estado en vivo, indicadores, gráfico, panel según rol, alertas, flujo e intersecciones. |
| `mapa.html` | Mapa con 3 intersecciones de Lima. Al pasar el puntero por un punto aparece una tarjeta con más datos; al elegirlo se ven todos sus indicadores. |
| `simulador.html` | Simulador del cruce + comparación inteligente vs. tiempo fijo con el mismo tráfico. |
| `incidencias.html` | Registrar problemas, asignar responsable y cambiar su estado. |
| `reportes.html` | Reporte de las simulaciones guardadas (imprimir/PDF o CSV). |

Los datos se guardan en el navegador (`localStorage`). Las cifras son simuladas, no mediciones reales.

**Acceso.** Todas las páginas piden iniciar sesión (`login.html`). La contraseña debe tener mínimo 6 caracteres y ser una sola palabra (sin espacios).
Los usuarios se guardan en `localStorage` solo para la demostración: en un sistema real la autenticación y los roles deben validarse en un servidor (con contraseñas con hash).

**Roles.** *Inspector*: toma y resuelve incidencias desde el dashboard. *Administrador*: gestiona usuarios y roles.
