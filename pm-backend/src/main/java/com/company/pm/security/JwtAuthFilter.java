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
 * Reads "Authorization: Bearer <token>", validates it, and populates the
 * Spring SecurityContext.  The orgId claim is stored in
 * Authentication.details (a simple String) so any controller can retrieve
 * the caller's organization without an extra DB lookup.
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
            String token = authHeader.substring(7);
            try {
                Claims claims  = jwtService.validateToken(token);
                String userId  = claims.getSubject();
                String role    = (String) claims.get("role");
                String orgId   = (String) claims.get("orgId");  // may be null for admin

                String springRole = toSpringRole(role);

                UsernamePasswordAuthenticationToken auth =
                        new UsernamePasswordAuthenticationToken(
                                userId,
                                null,
                                List.of(new SimpleGrantedAuthority(springRole)));

                // Store orgId in details so controllers can filter without a DB hit
                auth.setDetails(orgId);

                SecurityContextHolder.getContext().setAuthentication(auth);

            } catch (JwtException | IllegalArgumentException ex) {
                SecurityContextHolder.clearContext();
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                response.setContentType("application/json");
                response.getWriter().write("{\"message\":\"Invalid or expired token\"}");
                return;
            }
        }

        filterChain.doFilter(request, response);
    }

    private static String toSpringRole(String role) {
        if (role == null) return "ROLE_EMPLOYEE";
        return switch (role) {
            case "Administrator" -> "ROLE_ADMIN";
            case "Manager"       -> "ROLE_MANAGER";
            default              -> "ROLE_EMPLOYEE";
        };
    }
}
