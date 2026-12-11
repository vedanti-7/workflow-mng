package com.company.pm.repository;

import com.company.pm.entity.Project;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface ProjectRepository extends JpaRepository<Project, String> {
    List<Project> findByManagerId(String managerId);

    /** All projects belonging to a specific organization. */
    List<Project> findByOrganizationId(String organizationId);

    /** Projects for a manager scoped to an organization. */
    List<Project> findByManagerIdAndOrganizationId(String managerId, String organizationId);
}
