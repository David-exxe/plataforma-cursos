package com.academia.matricula.auth;

/**
 * ESTUDIANTE: compra cursos.
 * GESTOR:     "bibliotecario" del catálogo — crea, edita, publica u oculta cursos y ve quién se inscribió.
 *             No ve pagos, finanzas, comprobantes ni seguridad.
 * ADMIN:      todo lo anterior + pagos, finanzas, comprobantes, notificaciones, seguridad y el equipo.
 */
public enum Rol { ESTUDIANTE, GESTOR, ADMIN }
