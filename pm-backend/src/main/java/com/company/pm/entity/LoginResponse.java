package com.company.pm.entity;

/**
 * Login response DTO.
 *
 * Existing fields (id, name, role) and their getters are preserved exactly —
 * the Angular frontend and all existing tests depend on them.
 *
 * A new "token" field carries the signed JWT so callers can attach it as
 * an Authorization: Bearer header on subsequent requests.
 */
public class LoginResponse {
    private String id;
    private String name;
    private String role;
    private String token; // JWT — added for authentication; null on legacy code paths

    /** Full constructor used by AuthService after JWT wiring. */
    public LoginResponse(String id, String name, String role, String token) {
        this.id    = id;
        this.name  = name;
        this.role  = role;
        this.token = token;
    }

    public String getId()    { return id; }
    public String getName()  { return name; }
    public String getRole()  { return role; }
    public String getToken() { return token; }
}
