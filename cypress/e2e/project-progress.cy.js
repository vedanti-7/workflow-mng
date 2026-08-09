describe('Project Progress Feature - API Tests', () => {

  const managerId   = 'mng_neeta';
  const managerPass = 'Neeta@123';
  const empId       = 'emp_tina';
  const empPass     = 'T@123';
  const today       = new Date().toISOString().split('T')[0];

  beforeEach(() => cy.loginAs(managerId, managerPass));
  const auth = () => ({ Authorization: `Bearer ${Cypress.env('token')}` });

  // ── 1. Manager login returns token ────────────────────────────────────────
  it('should login manager via API', () => {
    cy.request({
      method: 'POST', url: 'http://localhost:8080/auth/login',
      body: { id: managerId, password: managerPass },
      headers: { 'Content-Type': 'application/json' }, failOnStatusCode: false
    }).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body.id).to.eq(managerId);
      expect(res.body.token).to.be.a('string').and.not.be.empty;
    });
  });

  // ── 2. Manager projects list ──────────────────────────────────────────────
  it('manager projects list returns valid data', () => {
    cy.request({
      method: 'GET', url: `http://localhost:8080/api/projects/manager/${managerId}`,
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body).to.be.an('array').with.length.gte(1);
      const p = res.body[0];
      expect(p.prjId).to.exist;
      expect(p.name).to.exist;
      cy.log(`Project: ${p.name}`);
    });
  });

  // ── 3. Project detail with progress data ─────────────────────────────────
  it('project detail endpoint returns assignedEmployees and updates', () => {
    cy.request({
      method: 'GET', url: `http://localhost:8080/api/projects/manager/${managerId}/detail`,
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body).to.be.an('array').with.length.gte(1);
      const p = res.body[0];
      expect(p).to.have.property('assignedEmployees');
      expect(p).to.have.property('acceptedBy');
      expect(p).to.have.property('updates');
    });
  });

  // ── 4. Employee login returns token ──────────────────────────────────────
  it('should login employee via API', () => {
    cy.request({
      method: 'POST', url: 'http://localhost:8080/auth/login',
      body: { id: empId, password: empPass },
      headers: { 'Content-Type': 'application/json' }, failOnStatusCode: false
    }).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body.id).to.eq(empId);
      expect(res.body.token).to.be.a('string').and.not.be.empty;
    });
  });

  // ── 5. Employee submits weekly update ────────────────────────────────────
  it('employee submits a weekly update with progress value', () => {
    cy.loginAs(empId, empPass);
    cy.request({
      method: 'GET', url: `http://localhost:8080/api/projects/employee/${empId}/current`,
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      expect(res.body.length).to.be.gte(1);
      cy.request({
        method: 'POST',
        url: `http://localhost:8080/api/projects/${res.body[0].prjId}/weekly-update`,
        body: { empId, date: today, workDone: 'Cypress: progress tracking', progress: 75 },
        headers: { ...auth(), 'Content-Type': 'application/json' }, failOnStatusCode: false
      }).then((u) => {
        expect(u.status).to.eq(200);
        expect(u.body.progress).to.eq(75);
        cy.log(`Progress: ${u.body.progress}%`);
      });
    });
  });

  // ── 6. Weekly logs retrievable ────────────────────────────────────────────
  it('weekly logs endpoint returns submitted progress entries', () => {
    cy.loginAs(empId, empPass);
    cy.request({
      method: 'GET', url: `http://localhost:8080/api/projects/employee/${empId}/current`,
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      cy.request({
        method: 'GET',
        url: `http://localhost:8080/api/projects/${res.body[0].prjId}/weekly-logs/${empId}`,
        headers: auth(), failOnStatusCode: false
      }).then((logs) => {
        expect(logs.status).to.eq(200);
        expect(logs.body).to.be.an('array').with.length.gte(1);
        expect(logs.body[0].work).to.exist;
      });
    });
  });

  // ── 7. Valid start/deadline for status calculation ────────────────────────
  it('project has valid start and deadline dates for status calculation', () => {
    cy.request({
      method: 'GET', url: `http://localhost:8080/api/projects/manager/${managerId}/detail`,
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      const p = res.body[0];
      const totalDays = (new Date(p.deadline) - new Date(p.startDate)) / 86400000;
      expect(totalDays).to.be.gt(0);
      cy.log(`Total days: ${totalDays}`);
    });
  });

  // ── 8. Per-employee update aggregation ───────────────────────────────────
  it('project detail updates array contains per-employee logs', () => {
    cy.request({
      method: 'GET', url: `http://localhost:8080/api/projects/manager/${managerId}/detail`,
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      const p = res.body[0];
      expect(p.updates).to.be.an('array');
      p.updates.forEach((u) => {
        expect(u.employeeId).to.exist;
        expect(u.weeklyLogs).to.be.an('array');
      });
    });
  });

  // ── 9. Non-existent project → not 200 ────────────────────────────────────
  it('rejects weekly update for non-existent project', () => {
    cy.loginAs(empId, empPass);
    cy.request({
      method: 'POST', url: 'http://localhost:8080/api/projects/non-existent-prj/weekly-update',
      body: { empId, date: today, workDone: 'Should not save', progress: 10 },
      headers: { ...auth(), 'Content-Type': 'application/json' }, failOnStatusCode: false
    }).then((res) => { expect(res.status).to.not.eq(200); });
  });

  // ── 10. Progress 0–100 ────────────────────────────────────────────────────
  it('all progress values in logs are between 0 and 100', () => {
    cy.loginAs(empId, empPass);
    cy.request({
      method: 'GET', url: `http://localhost:8080/api/projects/employee/${empId}/current`,
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      if (!res.body.length) { cy.log('No projects'); return; }
      cy.request({
        method: 'GET',
        url: `http://localhost:8080/api/projects/${res.body[0].prjId}/weekly-logs/${empId}`,
        headers: auth(), failOnStatusCode: false
      }).then((logs) => {
        logs.body.forEach((l) => {
          expect(l.progress).to.be.gte(0);
          expect(l.progress).to.be.lte(100);
        });
        cy.log('All progress values valid ✓');
      });
    });
  });

});
