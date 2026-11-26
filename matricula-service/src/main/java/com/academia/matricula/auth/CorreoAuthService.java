package com.academia.matricula.auth;

import com.academia.matricula.comun.CorreoSender;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

/** Correo con el codigo 2FA. Usa CorreoSender (SMTP o Brevo, segun CORREO_PROVEEDOR). */
@Service
public class CorreoAuthService {

    private final CorreoSender correo;

    public CorreoAuthService(CorreoSender correo) {
        this.correo = correo;
    }

    /** Lanza excepcion si el envio falla: el llamador decide que responderle al usuario. */
    public void enviarCodigo(String para, String nombre, String codigo, long minutosValidez) throws Exception {
        String html = "<div style='font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#222'>"
                + "<h2 style='color:#1f3a93'>Academia</h2>"
                + "<p>Hola " + HtmlUtils.htmlEscape(nombre == null ? "" : nombre) + ",</p>"
                + "<p>Usa este codigo para completar tu inicio de sesion:</p>"
                + "<p style='font-size:32px;letter-spacing:8px;font-weight:bold;margin:16px 0'>" + codigo + "</p>"
                + "<p>Vence en " + minutosValidez + " minutos. Si no fuiste tu, ignora este correo y cambia tu contrasena.</p>"
                + "<hr><small>Nunca compartas este codigo con nadie.</small></div>";
        correo.enviar(para, "Tu codigo de verificacion", html);
    }
}
