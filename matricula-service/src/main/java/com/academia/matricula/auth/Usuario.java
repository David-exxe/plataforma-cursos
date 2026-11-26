package com.academia.matricula.auth;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "usuarios")
@Getter @Setter @NoArgsConstructor
public class Usuario {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String nombre;
    private String email;
    private String telefono;
    private String documento;
    private String passwordHash;
    @Enumerated(EnumType.STRING)
    private Rol rol;
    /** 2FA activo: al iniciar sesion se envia un codigo de 6 digitos al correo del usuario. */
    private boolean totpActivo;
    /** Codigo 2FA vigente (solo el hash), su vencimiento, intentos fallidos y ultimo envio. */
    private String codigoHash;
    private Instant codigoExpiraEn;
    private int codigoIntentos;
    private Instant codigoEnviadoEn;
    private int intentosFallidos;
    private Instant bloqueadoHasta;
    private Instant creadoEn = Instant.now();
}
