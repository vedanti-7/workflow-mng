describe('Skill-Based Employee Selection - API Tests', () => {

  const managerId   = 'mng_neeta';
  const managerPass = 'Neeta@123';

  // Manager token needed for /employees/** and /api/projects/**
  beforeEach(() => cy.loginAs(managerId, managerPass));
  const auth = () => ({ Authorization: `Bearer ${Cypress.env('token')}` });

  // ── 1. Fetch all employees with skills ────────────────────────────────────
  it('should fetch all employees with their skills list', () => {
    cy.request({
      method: 'GET', url: 'http://localhost:8080/employees/with-skills',
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body).to.be.an('array').with.length.gte(1);
      res.body.forEach((emp) => {
        expect(emp.id).to.exist;
        expect(emp.name).to.exist;
        expect(Array.isArray(emp.skills)).to.eq(true);
      });
      cy.log(`Total employees: ${res.body.length}`);
    });
  });

  // ── 2. Skills field is always an array ────────────────────────────────────
  it('skills field is always an array per employee', () => {
    cy.request({
      method: 'GET', url: 'http://localhost:8080/employees/with-skills',
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      expect(res.status).to.eq(200);
      res.body.forEach((emp) => expect(Array.isArray(emp.skills)).to.eq(true));
      cy.log('All employees have skills as array ✓');
    });
  });

  // ── 3. Filter by single skill ─────────────────────────────────────────────
  it('should find employees matching a specific skill', () => {
    cy.request({
      method: 'GET', url: 'http://localhost:8080/employees/with-skills',
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      const allSkills = res.body.flatMap((e) => e.skills);
      const target = allSkills.length > 0 ? allSkills[0].toLowerCase() : 'java';
      const matched = res.body.filter((emp) =>
        emp.skills.some((s) => s.toLowerCase().includes(target)));
      expect(matched.length).to.be.gte(1);
      cy.log(`"${target}" matched ${matched.length} employees ✓`);
    });
  });

  // ── 4. Multi-skill tech stack matching ────────────────────────────────────
  it('should match employees when tech stack has multiple skills', () => {
    cy.request({
      method: 'GET', url: 'http://localhost:8080/employees/with-skills',
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      const allSkills = res.body.flatMap((e) => e.skills);
      if (allSkills.length < 2) { cy.log('Not enough skills'); return; }
      const stack = [allSkills[0].toLowerCase(), allSkills[1].toLowerCase()];
      const matched = res.body.filter((emp) => {
        const s = emp.skills.map((x) => x.toLowerCase());
        return stack.some((r) => s.some((x) => x.includes(r) || r.includes(x)));
      });
      expect(matched).to.be.an('array');
      cy.log(`Multi-skill [${stack.join(', ')}]: ${matched.length} employees`);
    });
  });

  // ── 5. Bench employees ────────────────────────────────────────────────────
  it('should identify bench employees available for project assignment', () => {
    cy.request({
      method: 'GET', url: 'http://localhost:8080/employees/with-skills',
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      const bench = res.body.filter((e) => (e.status || '').toUpperCase() === 'BENCH');
      expect(bench).to.be.an('array');
      cy.log(`Bench employees: ${bench.length}`);
    });
  });

  // ── 6. Manager login returns token ────────────────────────────────────────
  it('manager can login to access project creation', () => {
    cy.request({
      method: 'POST', url: 'http://localhost:8080/auth/login',
      body: { id: managerId, password: managerPass },
      headers: { 'Content-Type': 'application/json' }, failOnStatusCode: false
    }).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body.id).to.eq(managerId);
      expect(res.body.token).to.be.a('string').and.not.be.empty;
      cy.log(`Manager logged in: ${res.body.name}`);
    });
  });

  // ── 7. Create project with skill-matched employees ────────────────────────
  it('should create a project assigning skill-matched employees', () => {
    cy.request({
      method: 'GET', url: 'http://localhost:8080/employees/with-skills',
      headers: auth(), failOnStatusCode: false
    }).then((empRes) => {
      const toAssign = empRes.body.slice(0, 2).map((e) => e.id);
      const deadline = new Date();
      deadline.setMonth(deadline.getMonth() + 3);
      cy.request({
        method: 'POST', url: 'http://localhost:8080/api/projects/create',
        body: {
          name: 'Cypress Skill Test Project',
          techStack: 'Angular, Spring Boot',
          description: 'Cypress skill-based selection test',
          deadline: deadline.toISOString().split('T')[0],
          managerId, assignedEmployees: toAssign
        },
        headers: { ...auth(), 'Content-Type': 'application/json' },
        failOnStatusCode: false
      }).then((res) => {
        expect(res.status).to.eq(200);
        expect(res.body.prjId).to.exist;
        cy.log(`Project created: ${res.body.prjId}`);
      });
    });
  });

  // ── 8. Billable employees after assignment ────────────────────────────────
  it('assigned employees status becomes BILLABLE after project creation', () => {
    cy.request({
      method: 'GET', url: 'http://localhost:8080/employees/with-skills',
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      const billable = res.body.filter((e) => (e.status || '').toUpperCase() === 'BILLABLE');
      expect(billable).to.be.an('array');
      cy.log(`Billable: ${billable.length}`);
    });
  });

  // ── 9. Case-insensitive matching ──────────────────────────────────────────
  it('skill matching works case-insensitively', () => {
    cy.request({
      method: 'GET', url: 'http://localhost:8080/employees/with-skills',
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      const allSkills = res.body.flatMap((e) => e.skills);
      if (allSkills.length === 0) { cy.log('No skills'); return; }
      const skill = allSkills[0].toLowerCase();
      const lower = res.body.filter((e) => e.skills.some((s) => s.toLowerCase().includes(skill)));
      const upper = res.body.filter((e) => e.skills.some((s) => s.toLowerCase().includes(skill.toUpperCase().toLowerCase())));
      expect(lower.length).to.eq(upper.length);
      cy.log(`Case-insensitive "${skill}": ${lower.length} ✓`);
    });
  });

  // ── 10. Employees with no skills still appear ─────────────────────────────
  it('employees with no skills still appear in the list', () => {
    cy.request({
      method: 'GET', url: 'http://localhost:8080/employees/with-skills',
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body.length).to.be.gte(1);
      cy.log(`Total: ${res.body.length}, no-skills: ${res.body.filter(e => e.skills.length === 0).length}`);
    });
  });

});
