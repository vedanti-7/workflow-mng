package com.company.pm.config;

import com.company.pm.security.JwtAuthFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

/**
 * Security configuration.
 *
 * ── Public (no token required) ────────────────────────────────────────────
 *   POST /auth/login           AuthController
 *   POST /auth/signup          AuthController
 *   GET  /auth/check-id        AuthController
 *   POST /auth/forgot-password AuthController
 *   POST /auth/reset-password  AuthController
 *
 * ── Role-scoped (JWT required) ────────────────────────────────────────────
 *   /auth/admin/**             → ADMIN only          (AuthController admin sub-paths)
 *   /employees/**              → ADMIN | MANAGER     (EmployeeController)
 *   /employee/**               → ADMIN | MANAGER | EMPLOYEE (EmployeeProjectController)
 *   /api/projects/**           → ADMIN | MANAGER     (ProjectController)
 *   /api/leaves/**             → ADMIN | MANAGER | EMPLOYEE (LeaveController)
 *   /api/daily-tasks/**        → ADMIN | MANAGER | EMPLOYEE (DailyTaskController)
 *
 * CORS config is unchanged from the original — do not touch.
 */
@Configuration
public class SecurityConfig {

    private final JwtAuthFilter jwtAuthFilter;

    public SecurityConfig(JwtAuthFilter jwtAuthFilter) {
        this.jwtAuthFilter = jwtAuthFilter;
    }

    @Bean
    public BCryptPasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    // ── CORS — unchanged from original ────────────────────────────────────────
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        // allowedOriginPatterns is required when allowCredentials = true
        config.setAllowedOriginPatterns(List.of(
                "http://localhost:4200",
                "http://127.0.0.1:4200",
                "https://workflow-frontend-fabj.onrender.com"));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    // ── Filter chain ──────────────────────────────────────────────────────────
    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .csrf(csrf -> csrf.disable())
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .authorizeHttpRequests(auth -> auth

                // ── Public auth endpoints (no token needed) ────────────────
                .requestMatchers(
                    "/auth/login",
                    "/auth/signup",
                    "/auth/check-id",
                    "/auth/forgot-password",
                    "/auth/reset-password"
                ).permitAll()

                // ── Admin-only ─────────────────────────────────────────────
                // AuthController: /auth/admin/signup-requests (GET/POST/DELETE)
                // AuthController: /auth/admin/signup-requests/{id}/document
                .requestMatchers("/auth/admin/**").hasRole("ADMIN")

                // ── Admin + Manager ────────────────────────────────────────
                // EmployeeController: GET/POST/PUT/DELETE /employees/**
                .requestMatchers("/employees/**").hasAnyRole("ADMIN", "MANAGER")

                // ProjectController: all /api/projects/** routes
                // /api/projects/org is also accessible by employees (org-wide view)
                .requestMatchers("/api/projects/org").hasAnyRole("ADMIN", "MANAGER", "EMPLOYEE")
                .requestMatchers("/api/projects/**").hasAnyRole("ADMIN", "MANAGER")

                // ── All authenticated roles ────────────────────────────────
                // EmployeeProjectController: /employee/{empId}/allotted,current + accept-project
                .requestMatchers("/employee/**").hasAnyRole("ADMIN", "MANAGER", "EMPLOYEE")

                // LeaveController: /api/leaves/** (apply, balance, history, decisions)
                .requestMatchers("/api/leaves/**").hasAnyRole("ADMIN", "MANAGER", "EMPLOYEE")

                // DailyTaskController: /api/daily-tasks/** (add, get, respond)
                .requestMatchers("/api/daily-tasks/**").hasAnyRole("ADMIN", "MANAGER", "EMPLOYEE")

                // ── Catch-all: anything else must be authenticated ─────────
                .anyRequest().authenticated()
            )
            // JWT filter runs before Spring's own username/password filter
            .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}
