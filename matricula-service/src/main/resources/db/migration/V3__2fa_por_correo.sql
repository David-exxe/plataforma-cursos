-- =====================================================================
-- 2FA por correo: codigo de 6 dígitos enviado al email del usuario.
-- Reutiliza usuarios.totp_activo (creada/renombrada en V3) como bandera "2FA activo".
-- Se guarda solo el HASH (bcrypt) del codigo, su vencimiento y los intentos fallidos.
-- Los secretos TOTP dejan de usarse y se eliminan.
-- =====================================================================

ALTER TABLE usuarios
    ADD COLUMN IF NOT EXISTS codigo_hash        VARCHAR(100),                -- bcrypt del codigo vigente (NULL = no hay codigo)
    ADD COLUMN IF NOT EXISTS codigo_expira_en   TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS codigo_intentos    INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS codigo_enviado_en  TIMESTAMPTZ;                 -- para limitar los reenvios

ALTER TABLE usuarios
    DROP COLUMN IF EXISTS totp_secreto_cifrado,
    DROP COLUMN IF EXISTS totp_ultimo_paso;
