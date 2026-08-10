package com.company.pm.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

/**
 * Stateless JWT service — token generation and validation.
 *
 * Token payload:
 *   sub    → userId
 *   role   → role string ("Administrator", "Manager", or employee designation)
 *   orgId  → organization_id (e.g. "org_novatech")
 *   iat    → issued-at
 *   exp    → issued-at + 24 h
 */
@Service
public class JwtService {

    private static final long EXPIRY_MS = 24L * 60 * 60 * 1000;

    private final SecretKey signingKey;

    public JwtService(@Value("${jwt.secret}") String secret) {
        this.signingKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    /**
     * Generate a signed JWT containing userId, role, and organizationId.
     */
    public String generateToken(String userId, String role, String orgId) {
        Date now    = new Date();
        Date expiry = new Date(now.getTime() + EXPIRY_MS);
        return Jwts.builder()
                .subject(userId)
                .claim("role",  role)
                .claim("orgId", orgId)
                .issuedAt(now)
                .expiration(expiry)
                .signWith(signingKey)
                .compact();
    }

    /**
     * Backward-compatible overload — no orgId (used by admin login which has no org).
     */
    public String generateToken(String userId, String role) {
        return generateToken(userId, role, null);
    }

    public Claims validateToken(String token) {
        return Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public String extractUserId(String token) {
        return validateToken(token).getSubject();
    }

    public String extractRole(String token) {
        return (String) validateToken(token).get("role");
    }

    public String extractOrgId(String token) {
        return (String) validateToken(token).get("orgId");
    }
}
