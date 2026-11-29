# Frontend – rediseño del dashboard

## Cambios incluidos
- Un único diseño de dashboard para estudiantes de Inicial, Primaria y Secundaria.
- El nivel, grado, sección y nombre se obtienen del estudiante asociado a la sesión.
- Se corrigieron las referencias de los usuarios demo:
  - Mateo Rojas -> estudiante e5 (Inicial).
  - Sofía Ramírez -> estudiante e4 (Primaria).
  - Juan Pérez -> estudiante e1 (Secundaria).
- Se conservan las rutas existentes `/mis-calificaciones` y `/perfil`.
- Se conserva la URL de API configurada en `environment`.

## Instalación
En la raíz del proyecto:
```bash
nvm use 22
npm install
ng serve
```

El `tsconfig.json` raíz se incluyó como configuración base Angular 19 porque no fue incluido en los archivos recibidos. Si tu proyecto original tiene uno propio, conserva tu archivo original para mantener exactamente sus opciones de compilación.
