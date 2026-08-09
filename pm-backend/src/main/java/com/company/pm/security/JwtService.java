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
 * The signing key is read from the JWT_SECRET environment variable via the
 * Spring property binding  jwt.secret=${JWT_SECRET}.  A secret is never
 * hardcoded here.  The value must be at least 32 characters so HS256 is
 * satisfied.
 *
 * Token payload:
 *   sub  → userId  (e.g. "emp_tina", "mng_neeta", "AD_0001")
 *   role → role string (e.g. "Administrator", "Manager", "Developer")
 *   iat  → issued-at epoch seconds
 *   exp  → expiry  (issued-at + 24 h)
 *
 * This class is a plain @Service — it is NOT yet wired into SecurityConfig or
 * any filter.  That wiring happens in a later task.
 */
@Service
public class JwtService {

    /** 24 hours expressed in milliseconds. */
    private static final long EXPIRY_MS = 24L * 60 * 60 * 1000;

    private final SecretKey signingKey;

    /**
     * Spring injects the value of the property "jwt.secret".
     * In application.properties that property is defined as:
     *   jwt.secret=${JWT_SECRET:local-dev-secret-change-in-prod-32c}
     * so locally it falls back to the placeholder; in any real environment
     * JWT_SECRET must be set to a strong random string.
     */
    public JwtService(@Value("${jwt.secret}") String secret) {
        this.signingKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    // ── Token generation ──────────────────────────────────────────────────────

    /**
     * Build a signed JWT for the given user.
     *
     * @param userId the user's primary key (e.g. "emp_tina", "AD_0001")
     * @param role   freeform role string stored in the token claim "role"
     * @return compact, URL-safe signed JWT string
     */
    public String generateToken(String userId, String role) {
        Date now    = new Date();
        Date expiry = new Date(now.getTime() + EXPIRY_MS);

        return Jwts.builder()
                .subject(userId)
                .claim("role", role)
                .issuedAt(now)
                .expiration(expiry)
                .signWith(signingKey)
                .compact();
    }

    // ── Token validation ──────────────────────────────────────────────────────

    /**
     * Validate a token and return its Claims payload.
     *
     * Throws a {@link io.jsonwebtoken.JwtException} subclass if the token is
     * malformed, has an invalid signature, or has expired — callers should
     * catch that family and treat it as an authentication failure.
     *
     * @param token the raw JWT string (without the "Bearer " prefix)
     * @return parsed {@link Claims} — subject, role claim, expiry, etc.
     */
    public Claims validateToken(String token) {
        return Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    // ── Convenience extractors ────────────────────────────────────────────────

    /**
     * Extract the userId (JWT subject) from a valid token.
     *
     * @param token raw JWT string
     * @return userId stored in the "sub" claim
     */
    public String extractUserId(String token) {
        return validateToken(token).getSubject();
    }

    /**
     * Extract the role string from a valid token.
     *
     * @param token raw JWT string
     * @return role stored in the "role" claim (e.g. "Administrator", "Manager")
     */
    public String extractRole(String token) {
        return (String) validateToken(token).get("role");
    }
}
