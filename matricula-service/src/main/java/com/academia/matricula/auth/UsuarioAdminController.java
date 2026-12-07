package com.academia.matricula.auth;

import com.academia.matricula.comun.ApiException;
import com.academia.matricula.comun.Telefonos;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;

/**
 * "Equipo y usuarios" del panel: solo ADMIN (lo exige SeguridadConfig con /api/admin/**).
 * Permite crear cuentas del personal (gestores de cursos u otros administradores),
 * cambiar el rol de cualquier usuario y desbloquear cuentas bloqueadas por intentos fallidos.
 */
@RestController
@RequestMapping("/api/admin/usuarios")
public class UsuarioAdminController {

    private static final Logger log = LoggerFactory.getLogger(UsuarioAdminController.class);

    private final UsuarioRepository usuarios;
    private final PasswordEncoder encoder;

    public UsuarioAdminController(UsuarioRepository usuarios, PasswordEncoder encoder) {
        this.usuarios = usuarios;
        this.encoder = encoder;
    }

    public record UsuarioAdminDto(Long id, String nombre, String email, String telefono, String rol,
                                  boolean dosFactores, String metodo2fa, boolean bloqueado,
                                  Instant bloqueadoHasta, Instant creadoEn) {
        static UsuarioAdminDto de(Usuario u) {
            boolean bloqueado = u.getBloqueadoHasta() != null && u.getBloqueadoHasta().isAfter(Instant.now());
            return new UsuarioAdminDto(u.getId(), u.getNombre(), u.getEmail(), u.getTelefono(), u.getRol().name(),
                    u.isDosPasosActivo(), u.metodo2fa(), bloqueado, bloqueado ? u.getBloqueadoHasta() : null,
                    u.getCreadoEn());
        }
    }

    public record CrearUsuarioRequest(
            @NotBlank @Size(max = 120) String nombre,
            @NotBlank @Email @Size(max = 150) String email,
            @NotBlank @Pattern(regexp = "^\\+?[0-9 ]{9,15}$", message = "Telefono invalido") String telefono,
            @NotBlank @Size(min = 8, max = 72)
            @Pattern(regexp = "^(?=.*[A-Za-z])(?=.*\\d).+$", message = "Debe tener letras y numeros") String password,
            @NotNull Rol rol) {}

    public record CambiarRolRequest(@NotNull Rol rol) {}

    @GetMapping
    public List<UsuarioAdminDto> listar() {
        return usuarios.findAll(Sort.by(Sort.Direction.DESC, "creadoEn")).stream().map(UsuarioAdminDto::de).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public UsuarioAdminDto crear(@Valid @RequestBody CrearUsuarioRequest r, @AuthenticationPrincipal Jwt jwt) {
        String email = r.email().trim().toLowerCase();
        if (usuarios.existsByEmailIgnoreCase(email)) throw ApiException.conflicto("El correo ya esta registrado");
        Usuario u = new Usuario();
        u.setNombre(r.nombre().trim());
        u.setEmail(email);
        u.setTelefono(Telefonos.normalizar(r.telefono()));
        u.setPasswordHash(encoder.encode(r.password()));
        u.setRol(r.rol());
        Usuario guardado = usuarios.save(u);
        log.info("Admin {} creo la cuenta {} con rol {}", jwt.getSubject(), guardado.getId(), r.rol());
        return UsuarioAdminDto.de(guardado);
    }

    @PatchMapping("/{id}/rol")
    @Transactional
    public UsuarioAdminDto cambiarRol(@PathVariable Long id, @Valid @RequestBody CambiarRolRequest r,
                                      @AuthenticationPrincipal Jwt jwt) {
        Usuario u = usuarios.findById(id).orElseThrow(() -> ApiException.noEncontrado("Usuario no encontrado"));
        if (u.getId().equals(Long.valueOf(jwt.getSubject()))) {
            throw ApiException.invalido("No puedes cambiar tu propio rol");
        }
        if (u.getRol() == Rol.ADMIN && r.rol() != Rol.ADMIN && usuarios.countByRol(Rol.ADMIN) <= 1) {
            throw ApiException.conflicto("Debe quedar al menos un administrador");
        }
        u.setRol(r.rol());
        log.info("Admin {} cambio el rol de la cuenta {} a {}", jwt.getSubject(), u.getId(), r.rol());
        return UsuarioAdminDto.de(u);
    }

    @PostMapping("/{id}/desbloquear")
    @Transactional
    public UsuarioAdminDto desbloquear(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        Usuario u = usuarios.findById(id).orElseThrow(() -> ApiException.noEncontrado("Usuario no encontrado"));
        u.setBloqueadoHasta(null);
        u.setIntentosFallidos(0);
        log.info("Admin {} desbloqueo la cuenta {}", jwt.getSubject(), u.getId());
        return UsuarioAdminDto.de(u);
    }
}
