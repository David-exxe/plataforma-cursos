-- =====================================================================
-- Nuevo rol GESTOR (gestor de cursos / "bibliotecario" del catálogo).
-- Solo se amplía la restricción CHECK de usuarios.rol; no se modifica ningún dato.
-- =====================================================================
ALTER TABLE usuarios DROP CONSTRAINT IF EXISTS usuarios_rol_check;
ALTER TABLE usuarios ADD CONSTRAINT usuarios_rol_check CHECK (rol IN ('ESTUDIANTE', 'GESTOR', 'ADMIN'));
