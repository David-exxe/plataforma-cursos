// Tipos que devuelve cada microservicio (a traves del API Gateway)

export type Rol = 'ESTUDIANTE' | 'ADMIN';
export type Modalidad = 'ONLINE' | 'PRESENCIAL';
export type EstadoInscripcion = 'PENDIENTE_PAGO' | 'PAGADA' | 'VENCIDA' | 'CANCELADA';
export type EstadoPago = 'PENDIENTE' | 'EN_PROCESO' | 'APROBADO' | 'RECHAZADO' | 'REEMBOLSADO';
export type EstadoEnvio = 'PENDIENTE' | 'ENVIADO' | 'ERROR' | 'FALLIDO';

// ---------- matricula-service ----------
export interface Usuario {
  id: number;
  nombre: string;
  email: string;
  telefono: string;
  rol: Rol;
  dosFactores: boolean;
}

export interface LoginResponse {
  requiere2fa: boolean;
  accessToken: string | null;
  tokenTemporal: string | null;
  tipo: string | null;
  expiraEnSegundos: number;
  usuario: Usuario | null;
}

export interface RegistroRequest {
  nombre: string;
  email: string;
  telefono: string;
  documento: string;
  password: string;
}

export interface Configurar2fa {
  secreto: string;
  otpauthUri: string;
}

export interface Curso {
  id: number;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  modalidad: Modalidad;
  precio: number;
  moneda: string;
  fechaInicio: string; // yyyy-MM-dd
  horario: string | null;
  ubicacion: string | null;
  cupos: number;
  cuposDisponibles?: number;
  activo: boolean;
}

export interface CursoRequest {
  codigo: string;
  nombre: string;
  descripcion: string;
  modalidad: Modalidad;
  precio: number;
  moneda: string;
  fechaInicio: string;
  horario: string;
  ubicacion: string;
  cupos: number;
  activo: boolean;
}

export interface Inscripcion {
  id: number;
  cursoId: number;
  curso: string;
  modalidad: Modalidad;
  fechaInicio: string;
  horario: string | null;
  ubicacion: string | null;
  estado: EstadoInscripcion;
  monto: number;
  moneda: string;
  linkPago: string | null;
  fechaPago: string | null;
  creadoEn: string;
  estudiante: string | null;
  email: string | null;
}

// ---------- pagos-service ----------
export interface Pago {
  pagoId: string;
  inscripcionId: number;
  curso: string;
  monto: number;
  moneda: string;
  estado: EstadoPago;
  estadoDetalle: string | null;
  metodoPago: string | null;
  mpPaymentId: string | null;
  linkPago: string | null;
  fechaAprobacion: string | null;
  creadoEn: string;
}

// ---------- comprobantes-service ----------
export interface Comprobante {
  id: number;
  numero: string;
  inscripcionId: number;
  estudiante: string;
  email: string;
  curso: string;
  monto: number;
  moneda: string;
  fechaEmision: string;
  estadoEnvio: EstadoEnvio;
  intentosEnvio: number;
  ultimoError: string | null;
  enviadoEn: string | null;
}

// ---------- notificaciones-service ----------
export interface Notificacion {
  id: number;
  eventoId: string | null;
  tipo: string;
  telefono: string;
  mensaje: string;
  plantilla: string | null;
  estado: 'PENDIENTE' | 'ENVIADO' | 'ENTREGADO' | 'LEIDO' | 'FALLIDO';
  intentos: number;
  error: string | null;
  creadoEn: string;
  enviadoEn: string | null;
}

export interface MensajeChat {
  autor: 'YO' | 'BOT';
  texto: string;
  fecha: string;
}

// ---------- api-gateway ----------
export interface ServicioEstado {
  id: string;
  nombre: string;
  descripcion: string;
  latenciaMs: number;
  estado: 'UP' | 'DOWN' | 'SIN_RESPUESTA' | string;
  componentes: Record<string, string>;
  motivo?: string;
}

export interface EstadoSistema {
  consultadoEn: string;
  gateway: string;
  serviciosArriba: number;
  serviciosTotal: number;
  servicios: ServicioEstado[];
}

export interface IpBloqueada {
  ip: string;
  hasta: string;
  motivo: string;
}
