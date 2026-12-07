package com.academia.matricula.auth;

import com.academia.matricula.comun.ApiException;
import com.academia.matricula.comun.CorreoSender;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;

/**
 * Verificación en dos pasos por CORREO.
 * - Genera un código de 6 dígitos con SecureRandom y guarda solo su hash (BCrypt), nunca el código.
 * - El código vence a los {@link #MINUTOS_VALIDEZ} minutos (igual que el token temporal del login).
 * - Máximo {@link #MAX_INTENTOS} intentos por código: al agotarlos el código se invalida.
 * - Entre envíos hay que esperar {@link #SEGUNDOS_REENVIO} segundos (evita llenar el buzón / gastar la cuota de Brevo).
 * Los métodos no abren transacción propia: los llama AuthService dentro de la suya, así los cambios
 * sobre la entidad Usuario se guardan junto con el resto del flujo.
 */
@Service
public class CodigoCorreoService {

    private static final Logger log = LoggerFactory.getLogger(CodigoCorreoService.class);

    public static final int MINUTOS_VALIDEZ = 5;
    public static final int SEGUNDOS_REENVIO = 60;
    public static final int MAX_INTENTOS = 5;

    private final SecureRandom random = new SecureRandom();
    private final PasswordEncoder encoder;
    private final CorreoSender correo;

    public CodigoCorreoService(PasswordEncoder encoder, CorreoSender correo) {
        this.encoder = encoder;
        this.correo = correo;
    }

    public enum Motivo { LOGIN, ACTIVAR, DESACTIVAR }

    /**
     * Genera y envía un código nuevo.
     * @param forzarEspera true: si el último envío fue hace menos de 60 s responde 429.
     *                     false (login): si hay un código vigente enviado hace menos de 60 s, no reenvía y reutiliza ese.
     */
    public void enviar(Usuario u, Motivo motivo, boolean forzarEspera) {
        Instant ahora = Instant.now();
        boolean reciente = u.getCodigo2faEnviadoEn() != null
                && u.getCodigo2faEnviadoEn().plusSeconds(SEGUNDOS_REENVIO).isAfter(ahora);
        boolean vigente = u.getCodigo2faHash() != null && u.getCodigo2faExpiraEn() != null
                && u.getCodigo2faExpiraEn().isAfter(ahora);
        if (reciente) {
            if (forzarEspera) {
                long faltan = Duration.between(ahora, u.getCodigo2faEnviadoEn().plusSeconds(SEGUNDOS_REENVIO)).toSeconds() + 1;
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,
                        "Espera " + faltan + " segundos antes de pedir otro codigo");
            }
            if (vigente) return; // ya tiene un código válido en su bandeja
        }

        String codigo = String.format("%06d", random.nextInt(1_000_000));
        try {
            correo.enviar(u.getEmail(), asunto(motivo), html(u.getNombre(), codigo, motivo));
        } catch (Exception e) {
            log.error("No se pudo enviar el codigo 2FA a usuario {}: {}", u.getId(), e.getMessage());
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,
                    "No pudimos enviar el codigo a tu correo. Intenta de nuevo en unos minutos");
        }
        u.setCodigo2faHash(encoder.encode(codigo));
        u.setCodigo2faExpiraEn(ahora.plusSeconds(MINUTOS_VALIDEZ * 60L));
        u.setCodigo2faIntentos(0);
        u.setCodigo2faEnviadoEn(ahora);
        log.info("Codigo 2FA por correo ({}) enviado a usuario {}", motivo, u.getId());
    }

    /** true si el código es correcto (y lo consume). Si es incorrecto suma un intento. */
    public boolean verificar(Usuario u, String codigo) {
        if (u.getCodigo2faHash() == null || u.getCodigo2faExpiraEn() == null
                || u.getCodigo2faExpiraEn().isBefore(Instant.now())) {
            limpiar(u);
            throw ApiException.invalido("El codigo vencio. Pide uno nuevo");
        }
        if (encoder.matches(codigo, u.getCodigo2faHash())) {
            limpiar(u);
            return true;
        }
        u.setCodigo2faIntentos(u.getCodigo2faIntentos() + 1);
        if (u.getCodigo2faIntentos() >= MAX_INTENTOS) {
            limpiar(u);
            throw ApiException.invalido("Demasiados intentos con este codigo. Pide uno nuevo");
        }
        return false;
    }

    public void limpiar(Usuario u) {
        u.setCodigo2faHash(null);
        u.setCodigo2faExpiraEn(null);
        u.setCodigo2faIntentos(0);
    }

    /** "davi****@gmail.com" -> deja ver las 2 primeras letras y el dominio. */
    public static String enmascarar(String email) {
        if (email == null) return null;
        int at = email.indexOf('@');
        if (at <= 0) return email;
        String usuario = email.substring(0, at);
        String visible = usuario.length() <= 2 ? usuario.substring(0, 1) : usuario.substring(0, 2);
        return visible + "*".repeat(Math.max(3, usuario.length() - visible.length())) + email.substring(at);
    }

    private static String asunto(Motivo m) {
        return switch (m) {
            case LOGIN -> "Tu codigo para iniciar sesion";
            case ACTIVAR -> "Confirma la verificacion en dos pasos";
            case DESACTIVAR -> "Codigo para desactivar la verificacion en dos pasos";
        };
    }

    private static String html(String nombre, String codigo, Motivo m) {
        String accion = switch (m) {
            case LOGIN -> "Alguien (esperamos que tu) acaba de ingresar tu contrasena en Academia Cursos. Para terminar de iniciar sesion escribe este codigo:";
            case ACTIVAR -> "Para activar la verificacion en dos pasos por correo escribe este codigo:";
            case DESACTIVAR -> "Para desactivar la verificacion en dos pasos escribe este codigo:";
        };
        String digitos = codigo.substring(0, 3) + "&nbsp;" + codigo.substring(3);
        return "<div style='font-family:Segoe UI,Arial,sans-serif;max-width:480px;margin:auto;color:#1f2937'>"
                + "<div style='background:#4f46e5;color:#fff;padding:18px 24px;border-radius:12px 12px 0 0;font-size:18px;font-weight:600'>Academia Cursos</div>"
                + "<div style='border:1px solid #e5e7eb;border-top:0;padding:24px;border-radius:0 0 12px 12px'>"
                + "<p>Hola " + esc(nombre) + ",</p><p>" + accion + "</p>"
                + "<p style='font-size:34px;letter-spacing:6px;font-weight:700;text-align:center;background:#eef2ff;color:#3730a3;padding:14px;border-radius:10px;margin:22px 0'>" + digitos + "</p>"
                + "<p style='color:#6b7280;font-size:13px'>El codigo vence en " + MINUTOS_VALIDEZ + " minutos. Nunca lo compartas: nadie de Academia Cursos te lo pedira.</p>"
                + (m == Motivo.LOGIN ? "<p style='color:#b91c1c;font-size:13px'>Si no fuiste tu, cambia tu contrasena cuanto antes.</p>" : "")
                + "</div></div>";
    }

    private static String esc(String s) {
        return s == null ? "" : s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }
}
