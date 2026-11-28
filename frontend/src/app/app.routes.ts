import { Routes } from '@angular/router';
import { adminGuard, authGuard, invitadoGuard } from './core/guards';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/catalogo').then((m) => m.CatalogoPage), title: 'Cursos | Academia+' },
  { path: 'cursos/:id', loadComponent: () => import('./pages/curso-detalle').then((m) => m.CursoDetallePage), title: 'Curso | Academia+' },
  { path: 'login', canActivate: [invitadoGuard], loadComponent: () => import('./pages/login').then((m) => m.LoginPage), title: 'Ingresar | Academia+' },
  { path: 'registro', canActivate: [invitadoGuard], loadComponent: () => import('./pages/registro').then((m) => m.RegistroPage), title: 'Crear cuenta | Academia+' },
  { path: 'estado', loadComponent: () => import('./pages/estado-sistema').then((m) => m.EstadoSistemaPage), title: 'Estado del sistema | Academia+' },

  { path: 'mis-inscripciones', canActivate: [authGuard], loadComponent: () => import('./pages/mis-inscripciones').then((m) => m.MisInscripcionesPage), title: 'Mis cursos | Academia+' },
  { path: 'mis-comprobantes', canActivate: [authGuard], loadComponent: () => import('./pages/mis-comprobantes').then((m) => m.MisComprobantesPage), title: 'Mis comprobantes | Academia+' },
  { path: 'asistente', canActivate: [authGuard], loadComponent: () => import('./pages/asistente').then((m) => m.AsistentePage), title: 'Asistente | Academia+' },
  { path: 'perfil', canActivate: [authGuard], loadComponent: () => import('./pages/perfil').then((m) => m.PerfilPage), title: 'Mi cuenta | Academia+' },
  { path: 'pago-simulado', canActivate: [authGuard], loadComponent: () => import('./pages/pago-simulado').then((m) => m.PagoSimuladoPage), title: 'Pago de prueba | Academia+' },
  { path: 'pago/resultado', canActivate: [authGuard], loadComponent: () => import('./pages/pago-resultado').then((m) => m.PagoResultadoPage), title: 'Resultado del pago | Academia+' },

  {
    path: 'admin',
    canActivate: [adminGuard],
    loadComponent: () => import('./pages/admin/admin-layout').then((m) => m.AdminLayout),
    children: [
      { path: '', loadComponent: () => import('./pages/admin/dashboard').then((m) => m.DashboardPage), title: 'Panel | Academia+' },
      { path: 'cursos', loadComponent: () => import('./pages/admin/admin-cursos').then((m) => m.AdminCursosPage), title: 'Cursos | Admin' },
      { path: 'inscripciones', loadComponent: () => import('./pages/admin/admin-inscripciones').then((m) => m.AdminInscripcionesPage), title: 'Inscripciones | Admin' },
      { path: 'pagos', loadComponent: () => import('./pages/admin/admin-pagos').then((m) => m.AdminPagosPage), title: 'Pagos | Admin' },
      { path: 'comprobantes', loadComponent: () => import('./pages/admin/admin-comprobantes').then((m) => m.AdminComprobantesPage), title: 'Comprobantes | Admin' },
      { path: 'notificaciones', loadComponent: () => import('./pages/admin/admin-notificaciones').then((m) => m.AdminNotificacionesPage), title: 'WhatsApp | Admin' },
      { path: 'seguridad', loadComponent: () => import('./pages/admin/admin-seguridad').then((m) => m.AdminSeguridadPage), title: 'Seguridad | Admin' },
    ],
  },

  { path: '**', loadComponent: () => import('./pages/no-encontrado').then((m) => m.NoEncontradoPage), title: 'No encontrado | Academia+' },
];
