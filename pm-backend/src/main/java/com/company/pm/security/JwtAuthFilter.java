package com.company.pm.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/**
 * JWT authentication filter.
 *
 * Reads the "Authorization: Bearer <token>" header on every request.
 * When a valid token is present, the Spring Security context is populated so
 * that downstream role checks (hasRole / hasAnyRole) work correctly.
 *
 * The filter is intentionally lenient when the header is absent — it simply
 * passes the request along unauthenticated, letting SecurityConfig decide
 * whether the endpoint requires authentication.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * IMPORTANT: this filter is NOT yet registered in SecurityConfig.
 * Wiring it into the filter chain is a separate task.
 * ──────────────────────────────────────────────────────────────────────────
 */
@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtService jwtService;

    public JwtAuthFilter(JwtService jwtService) {
        this.jwtService = jwtService;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest  request,
                                    HttpServletResponse response,
                                    FilterChain         filterChain)
            throws ServletException, IOException {

        String authHeader = request.getHeader("Authorization");

        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7); // strip "Bearer "
            try {
                Claims claims = jwtService.validateToken(token);
                String userId     = claims.getSubject();
                String roleString = (String) claims.get("role");

                // Map the freeform role string to a Spring Security ROLE_ authority:
                //   "Administrator" → ROLE_ADMIN
                //   "Manager"       → ROLE_MANAGER
                //   anything else   → ROLE_EMPLOYEE  (employee designations)
                String springRole = toSpringRole(roleString);

                UsernamePasswordAuthenticationToken authentication =
                        new UsernamePasswordAuthenticationToken(
                                userId,
                                null,
                                List.of(new SimpleGrantedAuthority(springRole)));

                SecurityContextHolder.getContext().setAuthentication(authentication);

            } catch (JwtException | IllegalArgumentException ex) {
                // Token is present but invalid or expired.
                // Clear the context and return 401 immediately.
                SecurityContextHolder.clearContext();
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                response.setContentType("application/json");
                response.getWriter().write("{\"message\":\"Invalid or expired token\"}");
                return;
            }
        }

        // No token, or token was valid → continue the filter chain.
        filterChain.doFilter(request, response);
    }

    /**
     * Convert the role string embedded in the JWT to a Spring Security
     * ROLE_* authority string.
     *
     * Mapping:
     *   "Administrator" → ROLE_ADMIN
     *   "Manager"       → ROLE_MANAGER
     *   <anything else> → ROLE_EMPLOYEE
     */
    private static String toSpringRole(String role) {
        if (role == null) return "ROLE_EMPLOYEE";
        return switch (role) {
            case "Administrator" -> "ROLE_ADMIN";
            case "Manager"       -> "ROLE_MANAGER";
            default              -> "ROLE_EMPLOYEE";
        };
    }
}
