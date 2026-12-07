-- =====================================================================
-- Verificación en dos pasos por CORREO (además de la app autenticadora TOTP).
-- El usuario elige UNO de los dos métodos: totp_habilitado o correo_2fa_habilitado.
-- Del código solo se guarda el HASH (BCrypt), su vencimiento, los intentos fallidos
-- y la hora del último envío (para limitar los reenvíos). Nada del TOTP se toca.
-- =====================================================================
ALTER TABLE usuarios
    ADD COLUMN IF NOT EXISTS correo_2fa_habilitado BOOLEAN     NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS codigo_2fa_hash       VARCHAR(100),
    ADD COLUMN IF NOT EXISTS codigo_2fa_expira_en  TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS codigo_2fa_intentos   INT         NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS codigo_2fa_enviado_en TIMESTAMPTZ;
