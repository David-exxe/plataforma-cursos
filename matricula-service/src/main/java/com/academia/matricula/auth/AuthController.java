package com.academia.matricula.auth;

import com.academia.matricula.auth.AuthDtos.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService auth;

    public AuthController(AuthService auth) {
        this.auth = auth;
    }

    @PostMapping("/registro")
    @ResponseStatus(HttpStatus.CREATED)
    public UsuarioDto registro(@Valid @RequestBody RegistroRequest r) {
        return auth.registrar(r);
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest r) {
        return auth.login(r);
    }

    @PostMapping("/2fa/verificar")
    public LoginResponse verificar2fa(@Valid @RequestBody Verificar2faRequest r) {
        return auth.verificar2fa(r);
    }

    /** Público: reenvía el código por correo durante el login (requiere el token temporal). */
    @PostMapping("/2fa/reenviar")
    public LoginResponse reenviar2fa(@Valid @RequestBody TokenTemporalRequest r) {
        return auth.reenviar2fa(r);
    }

    @PostMapping("/2fa/correo/enviar")
    public CodigoEnviadoResponse enviarCodigoCorreo(@AuthenticationPrincipal Jwt jwt) {
        return auth.enviarCodigoCorreo(Long.valueOf(jwt.getSubject()));
    }

    @PostMapping("/2fa/correo/activar")
    public UsuarioDto activarCorreo(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CodigoRequest r) {
        return auth.activarCorreo2fa(Long.valueOf(jwt.getSubject()), r.codigo());
    }

    @PostMapping("/2fa/correo/desactivar")
    public UsuarioDto desactivarCorreo(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CodigoRequest r) {
        return auth.desactivarCorreo2fa(Long.valueOf(jwt.getSubject()), r.codigo());
    }

    @GetMapping("/me")
    public UsuarioDto me(@AuthenticationPrincipal Jwt jwt) {
        return auth.perfil(Long.valueOf(jwt.getSubject()));
    }

    @PostMapping("/2fa/configurar")
    public Configurar2faResponse configurar(@AuthenticationPrincipal Jwt jwt) {
        return auth.configurar2fa(Long.valueOf(jwt.getSubject()));
    }

    @PostMapping("/2fa/activar")
    public UsuarioDto activar(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CodigoRequest r) {
        return auth.activar2fa(Long.valueOf(jwt.getSubject()), r.codigo());
    }

    @PostMapping("/2fa/desactivar")
    public UsuarioDto desactivar(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CodigoRequest r) {
        return auth.desactivar2fa(Long.valueOf(jwt.getSubject()), r.codigo());
    }
}
