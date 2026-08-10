package com.company.pm.entity;

/**
 * Login response DTO.
 * Fields: id, name, role, token, organizationId.
 * All existing fields preserved; organizationId added for org-scoping.
 */
public class LoginResponse {
    private String id;
    private String name;
    private String role;
    private String token;
    private String organizationId;

    public LoginResponse(String id, String name, String role, String token, String organizationId) {
        this.id             = id;
        this.name           = name;
        this.role           = role;
        this.token          = token;
        this.organizationId = organizationId;
    }

    public String getId()             { return id; }
    public String getName()           { return name; }
    public String getRole()           { return role; }
    public String getToken()          { return token; }
    public String getOrganizationId() { return organizationId; }
}
