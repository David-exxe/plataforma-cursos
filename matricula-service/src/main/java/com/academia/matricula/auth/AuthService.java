package com.academia.matricula.auth;

import com.academia.matricula.auth.AuthDtos.*;
import com.academia.matricula.comun.ApiException;
import com.academia.matricula.comun.Telefonos;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private static final String MSG_BLOQUEO = "Cuenta bloqueada temporalmente por intentos fallidos";
    /** Tiempo minimo entre dos envios de codigo al mismo usuario (evita spam de correos). */
    private static final int SEGUNDOS_ENTRE_ENVIOS = 30;

    private final UsuarioRepository usuarios;
    private final PasswordEncoder encoder;
    private final TokenService tokens;
    private final CorreoAuthService correo;
    private final JwtDecoder decoder2fa;
    private final SecureRandom random = new SecureRandom();
    private final int maxIntentos;
    private final int minutosBloqueo;

    public AuthService(UsuarioRepository usuarios, PasswordEncoder encoder, TokenService tokens, CorreoAuthService correo,
                       @Qualifier("jwtDecoder2fa") JwtDecoder decoder2fa,
                       @Value("${seguridad.max-intentos-login}") int maxIntentos,
                       @Value("${seguridad.minutos-bloqueo-cuenta}") int minutosBloqueo) {
        this.usuarios = usuarios;
        this.encoder = encoder;
        this.tokens = tokens;
        this.correo = correo;
        this.decoder2fa = decoder2fa;
        this.maxIntentos = maxIntentos;
        this.minutosBloqueo = minutosBloqueo;
    }

    @Transactional
    public UsuarioDto registrar(RegistroRequest r) {
        String email = r.email().trim().toLowerCase();
        if (usuarios.existsByEmailIgnoreCase(email)) throw ApiException.conflicto("El correo ya esta registrado");
        Usuario u = new Usuario();
        u.setNombre(r.nombre().trim());
        u.setEmail(email);
        u.setTelefono(Telefonos.normalizar(r.telefono()));
        u.setDocumento(r.documento());
        u.setPasswordHash(encoder.encode(r.password()));
        u.setRol(Rol.ESTUDIANTE);
        return UsuarioDto.de(usuarios.save(u));
    }

    /**
     * Paso 1 del login. Mensaje de error generico para no revelar si el correo existe.
     * Con 2FA activo envia el codigo de 6 digitos al correo del usuario y devuelve el token temporal.
     * noRollbackFor: el contador de intentos fallidos debe guardarse aunque se lance la excepcion.
     */
    @Transactional(noRollbackFor = ApiException.class)
    public LoginResponse login(LoginRequest r) {
        Usuario u = usuarios.findByEmailIgnoreCase(r.email().trim())
                .orElseThrow(() -> ApiException.noAutorizado("Credenciales invalidas"));

        if (u.getBloqueadoHasta() != null && u.getBloqueadoHasta().isAfter(Instant.now())) {
            throw ApiException.noAutorizado(MSG_BLOQUEO);
        }
        if (!encoder.matches(r.password(), u.getPasswordHash())) {
            registrarFallo(u);
            throw ApiException.noAutorizado("Credenciales invalidas");
        }
        u.setIntentosFallidos(0);
        u.setBloqueadoHasta(null);

        if (u.isTotpActivo()) {
            enviarCodigo(u, false);
            return LoginResponse.pendiente2fa(tokens.tokenTemporal2fa(u), tokens.segundos2fa(), enmascarar(u.getEmail()));
        }
        return LoginResponse.completo(tokens.tokenAcceso(u), tokens.segundosAcceso(), UsuarioDto.de(u));
    }

    /** Paso 2 del login: token temporal + codigo recibido por correo. El codigo es de un solo uso. */
    @Transactional(noRollbackFor = ApiException.class)
    public LoginResponse verificar2fa(Verificar2faRequest r) {
        Usuario u = usuarioDeTemporal(r.tokenTemporal());
        if (!u.isTotpActivo()) throw ApiException.invalido("El usuario no tiene 2FA activo");
        if (u.getBloqueadoHasta() != null && u.getBloqueadoHasta().isAfter(Instant.now())) {
            throw ApiException.noAutorizado(MSG_BLOQUEO);
        }

        if (u.getCodigoHash() == null || u.getCodigoExpiraEn() == null) {
            throw ApiException.noAutorizado("Codigo vencido o ya usado. Solicita uno nuevo");
        }
        if (!u.getCodigoExpiraEn().isAfter(Instant.now())) {
            limpiarCodigo(u);
            throw ApiException.noAutorizado("Codigo vencido o ya usado. Solicita uno nuevo");
        }
        if (!encoder.matches(r.codigo(), u.getCodigoHash())) {
            u.setCodigoIntentos(u.getCodigoIntentos() + 1);
            boolean agotado = u.getCodigoIntentos() >= maxIntentos;
            if (agotado) limpiarCodigo(u); // demasiados intentos: el codigo se invalida (y la cuenta se bloquea)
            registrarFallo(u);
            throw ApiException.noAutorizado(agotado ? MSG_BLOQUEO : "Codigo 2FA incorrecto");
        }

        limpiarCodigo(u); // un solo uso
        u.setIntentosFallidos(0);
        return LoginResponse.completo(tokens.tokenAcceso(u), tokens.segundosAcceso(), UsuarioDto.de(u));
    }

    /** Reenvio del codigo con el token temporal. Devuelve un token temporal nuevo (otros 5 min). */
    @Transactional(noRollbackFor = ApiException.class)
    public LoginResponse reenviar2fa(Reenviar2faRequest r) {
        Usuario u = usuarioDeTemporal(r.tokenTemporal());
        if (!u.isTotpActivo()) throw ApiException.invalido("El usuario no tiene 2FA activo");
        if (u.getBloqueadoHasta() != null && u.getBloqueadoHasta().isAfter(Instant.now())) {
            throw ApiException.noAutorizado(MSG_BLOQUEO);
        }
        enviarCodigo(u, true);
        return LoginResponse.pendiente2fa(tokens.tokenTemporal2fa(u), tokens.segundos2fa(), enmascarar(u.getEmail()));
    }

    /** Activa el 2FA por correo del usuario autenticado (idempotente). */
    @Transactional
    public UsuarioDto activar2fa(Long usuarioId) {
        Usuario u = obtener(usuarioId);
        u.setTotpActivo(true);
        limpiarCodigo(u);
        log.info("2FA por correo activado para usuario {}", u.getId());
        return UsuarioDto.de(u);
    }

    /** Desactiva el 2FA por correo del usuario autenticado (idempotente). */
    @Transactional
    public UsuarioDto desactivar2fa(Long usuarioId) {
        Usuario u = obtener(usuarioId);
        u.setTotpActivo(false);
        limpiarCodigo(u);
        log.info("2FA por correo desactivado para usuario {}", u.getId());
        return UsuarioDto.de(u);
    }

    @Transactional(readOnly = true)
    public UsuarioDto perfil(Long usuarioId) {
        return UsuarioDto.de(obtener(usuarioId));
    }

    private Usuario obtener(Long id) {
        return usuarios.findById(id).orElseThrow(() -> ApiException.noEncontrado("Usuario no encontrado"));
    }

    private Usuario usuarioDeTemporal(String tokenTemporal) {
        Jwt temporal;
        try {
            temporal = decoder2fa.decode(tokenTemporal);
        } catch (JwtException e) {
            throw ApiException.noAutorizado("Token temporal invalido o expirado. Inicia sesion de nuevo");
        }
        return usuarios.findById(Long.valueOf(temporal.getSubject()))
                .orElseThrow(() -> ApiException.noAutorizado("Usuario no encontrado"));
    }

    /**
     * Genera un codigo de 6 digitos, guarda solo su hash con vencimiento y lo envia al correo del usuario.
     * En el login, si ya se envio uno hace menos de 30 s y sigue vigente, no se reenvia (sigue valido).
     * En el reenvio manual, pedirlo antes de tiempo es un conflicto.
     */
    private void enviarCodigo(Usuario u, boolean reenvioManual) {
        Instant ahora = Instant.now();
        boolean vigente = u.getCodigoHash() != null && u.getCodigoExpiraEn() != null && u.getCodigoExpiraEn().isAfter(ahora);
        boolean reciente = vigente && u.getCodigoEnviadoEn() != null
                && u.getCodigoEnviadoEn().plusSeconds(SEGUNDOS_ENTRE_ENVIOS).isAfter(ahora);
        if (reciente) {
            if (reenvioManual) throw ApiException.conflicto("Espera unos segundos antes de pedir otro codigo");
            return;
        }

        String codigo = String.format("%06d", random.nextInt(1_000_000));
        u.setCodigoHash(encoder.encode(codigo));
        u.setCodigoExpiraEn(ahora.plusSeconds(tokens.segundos2fa()));
        u.setCodigoIntentos(0);
        u.setCodigoEnviadoEn(ahora);
        try {
            correo.enviarCodigo(u.getEmail(), u.getNombre(), codigo, tokens.segundos2fa() / 60);
        } catch (Exception e) {
            limpiarCodigo(u);
            log.warn("No se pudo enviar el codigo 2FA al usuario {}: {}", u.getId(), e.getMessage());
            throw new ApiException(HttpStatus.FAILED_DEPENDENCY, "No se pudo enviar el codigo al correo. Intenta de nuevo");
        }
    }

    private void limpiarCodigo(Usuario u) {
        u.setCodigoHash(null);
        u.setCodigoExpiraEn(null);
        u.setCodigoIntentos(0);
        u.setCodigoEnviadoEn(null);
    }

    /** juan.perez@mail.com -> j***@mail.com */
    private static String enmascarar(String email) {
        int arroba = email == null ? -1 : email.indexOf('@');
        if (arroba <= 0) return "tu correo";
        return email.charAt(0) + "***" + email.substring(arroba);
    }

    private void registrarFallo(Usuario u) {
        u.setIntentosFallidos(u.getIntentosFallidos() + 1);
        if (u.getIntentosFallidos() >= maxIntentos) {
            u.setBloqueadoHasta(Instant.now().plus(minutosBloqueo, ChronoUnit.MINUTES));
            u.setIntentosFallidos(0);
            log.warn("Cuenta {} bloqueada {} min por intentos fallidos", u.getEmail(), minutosBloqueo);
        }
        usuarios.save(u);
    }
}
