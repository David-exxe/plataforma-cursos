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
    private String totpSecretoCifrado;
    private boolean totpHabilitado;
    private Long totpUltimoPaso;

    /* 2FA por correo (V3): código de 6 dígitos enviado al email; solo se guarda su hash */
    @Column(name = "correo_2fa_habilitado")
    private boolean correo2faHabilitado;
    @Column(name = "codigo_2fa_hash")
    private String codigo2faHash;
    @Column(name = "codigo_2fa_expira_en")
    private Instant codigo2faExpiraEn;
    @Column(name = "codigo_2fa_intentos")
    private int codigo2faIntentos;
    @Column(name = "codigo_2fa_enviado_en")
    private Instant codigo2faEnviadoEn;

    private int intentosFallidos;
    private Instant bloqueadoHasta;
    private Instant creadoEn = Instant.now();

    /** true si tiene activa la verificación en dos pasos por cualquiera de los dos métodos. */
    public boolean isDosPasosActivo() {
        return totpHabilitado || correo2faHabilitado;
    }

    /** "APP", "CORREO" o null si no tiene 2FA. */
    public String metodo2fa() {
        return totpHabilitado ? "APP" : correo2faHabilitado ? "CORREO" : null;
    }
}
