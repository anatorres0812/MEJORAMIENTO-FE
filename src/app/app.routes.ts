
import { Routes } from '@angular/router';

import {
  authGuard,
  noAuthGuard,
  roleGuard
} from './core/guards/auth.guard';

import { MainLayoutComponent } from './core/layouts/main-layout.component';
import { ROL } from './core/models/usuario.model';

const {
  ADMINISTRADOR: ADMIN,
  PROFESOR,
  ESTUDIANTE
} = ROL;

export const routes: Routes = [

  // ==========================================
  // PÁGINA DE INICIO
  // ==========================================
  {
    path: '',
    loadComponent: () =>
      import('./features/landing/pages/landing.component')
        .then(m => m.LandingComponent),
    pathMatch: 'full'
  },

  // ==========================================
  // AUTENTICACIÓN (SIN LAYOUT)
  // ==========================================
  {
    path: 'auth',
    canActivate: [noAuthGuard],
    children: [
      {
        path: 'login',
        loadComponent: () =>
          import('./features/auth/pages/login/login.component')
            .then(m => m.LoginComponent)
      },
      {
        path: '',
        redirectTo: 'login',
        pathMatch: 'full'
      }
    ]
  },

  // ==========================================
  // APLICACIÓN CON LAYOUT PRINCIPAL
  // ==========================================
  {
    path: '',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    children: [

      // DASHBOARD
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/pages/dashboard.component')
            .then(m => m.DashboardComponent)
      },

      // ======================================
      // SOLO ADMINISTRADOR
      // ======================================
      {
        path: 'profesores',
        canActivate: [roleGuard([ADMIN])],
        loadComponent: () =>
          import('./features/profesores/pages/profesores.component')
            .then(m => m.ProfesoresComponent)
      },
      {
        path: 'matriculas',
        canActivate: [roleGuard([ADMIN])],
        loadChildren: () =>
          import('./features/matriculas/matriculas.routes')
            .then(m => m.MATRICULAS_ROUTES)
      },
      {
        path: 'aulas',
        canActivate: [roleGuard([ADMIN])],
        loadComponent: () =>
          import('./features/aulas/pages/aulas.component')
            .then(m => m.AulasComponent)
      },
      {
        path: 'grados',
        canActivate: [roleGuard([ADMIN])],
        loadComponent: () =>
          import('./features/grados/pages/grados.component')
            .then(m => m.GradosComponent)
      },
      {
        path: 'periodos',
        canActivate: [roleGuard([ADMIN])],
        loadComponent: () =>
          import('./features/periodos/pages/periodos.component')
            .then(m => m.PeriodosComponent)
      },
      {
        path: 'ventas',
        canActivate: [roleGuard([ADMIN])],
        loadComponent: () =>
          import('./features/ventas/pages/ventas.component')
            .then(m => m.VentasComponent)
      },
      {
        path: 'productos',
        canActivate: [roleGuard([ADMIN])],
        loadComponent: () =>
          import('./features/productos/pages/productos.component')
            .then(m => m.ProductosComponent)
      },

      // ======================================
      // ADMINISTRADOR Y PROFESOR
      // ======================================
      {
        path: 'estudiantes',
        canActivate: [roleGuard([ADMIN, PROFESOR])],
        loadComponent: () =>
          import('./features/estudiantes/pages/estudiantes.component')
            .then(m => m.EstudiantesComponent)
      },
      {
        path: 'cursos',
        canActivate: [roleGuard([ADMIN, PROFESOR])],
        loadComponent: () =>
          import('./features/cursos/pages/cursos.component')
            .then(m => m.CursosComponent)
      },
      {
        path: 'competencias',
        canActivate: [roleGuard([ADMIN, PROFESOR])],
        loadComponent: () =>
          import('./features/competencias/pages/competencias.component')
            .then(m => m.CompetenciasComponent)
      },

      // REGISTRO DE NOTAS
      {
        path: 'notas',
        canActivate: [roleGuard([ADMIN, PROFESOR])],
        loadComponent: () =>
          import('./features/notas/pages/notas.component')
            .then(m => m.NotasComponent)
      },
      {
        path: 'asistencias',
        canActivate: [roleGuard([ADMIN, PROFESOR])],
        loadComponent: () =>
          import('./features/asistencias/pages/asistencias.component')
            .then(m => m.AsistenciasComponent)
      },
      {
        path: 'reportes',
        canActivate: [roleGuard([ADMIN, PROFESOR])],
        loadComponent: () =>
          import('./features/reportes/pages/reportes.component')
            .then(m => m.ReportesComponent)
      },

      // ======================================
      // SOLO ESTUDIANTE
      // ======================================
      {
        path: 'mis-calificaciones',
        canActivate: [roleGuard([ESTUDIANTE])],
        loadComponent: () =>
          import('./features/alumno/pages/mis-calificaciones.component')
            .then(m => m.MisCalificacionesComponent)
      },

      // ======================================
      // TODOS LOS USUARIOS AUTENTICADOS
      // ======================================
      {
        path: 'perfil',
        loadComponent: () =>
          import('./features/perfil/pages/perfil.component')
            .then(m => m.PerfilComponent)
      }
    ]
  },

  // ==========================================
  // RUTA NO ENCONTRADA
  // ==========================================
  {
    path: '**',
    redirectTo: 'dashboard'
  }
];
