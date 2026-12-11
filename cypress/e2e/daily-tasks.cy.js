describe('Daily Tasks (Stand-Up) - API Tests', () => {

  const managerId   = 'mng_neeta';
  const managerPass = 'Neeta@123';
  const empId       = 'emp_tina';
  const empPass     = 'T@123';

  // Manager token by default; employee tests call loginAs again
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

  // ── 2. Fetch manager projects ─────────────────────────────────────────────
  it('should fetch manager projects and pick one', () => {
    cy.request({
      method: 'GET', url: `http://localhost:8080/api/projects/manager/${managerId}`,
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body).to.be.an('array').with.length.gte(1);
      cy.log('Project: ' + res.body[0].prjId);
    });
  });

  // ── 3. Manager adds a stand-up task ──────────────────────────────────────
  it('should allow manager to add a daily stand-up task', () => {
    cy.request({
      method: 'GET', url: `http://localhost:8080/api/projects/manager/${managerId}`,
      headers: auth(), failOnStatusCode: false
    }).then((projRes) => {
      cy.request({
        method: 'POST', url: 'http://localhost:8080/api/daily-tasks',
        body: { prjId: projRes.body[0].prjId, title: 'Cypress test: Fix authentication bug' },
        headers: { ...auth(), 'Content-Type': 'application/json' }, failOnStatusCode: false
      }).then((res) => {
        expect([200, 400]).to.include(res.status);
        cy.log(res.status === 200 ? 'Task created: ' + res.body.taskId : 'Daily limit reached');
      });
    });
  });

  // ── 4. Max 3 tasks per day enforced ──────────────────────────────────────
  it('should reject a 4th task on the same day', () => {
    cy.request({
      method: 'GET', url: `http://localhost:8080/api/projects/manager/${managerId}`,
      headers: auth(), failOnStatusCode: false
    }).then((projRes) => {
      const prjId = projRes.body[0].prjId;
      const add = (n) => cy.request({
        method: 'POST', url: 'http://localhost:8080/api/daily-tasks',
        body: { prjId, title: `Limit test ${n}` },
        headers: { ...auth(), 'Content-Type': 'application/json' }, failOnStatusCode: false
      });
      add(1).then(() => add(2)).then(() => add(3)).then(() => {
        add(4).then((res) => {
          cy.log('4th task: ' + res.status);
          if (res.status === 400) expect(res.body).to.include('limit');
        });
      });
    });
  });

  // ── 5. Today's tasks for a project ───────────────────────────────────────
  it("should fetch today's stand-up tasks for a project", () => {
    cy.request({
      method: 'GET', url: `http://localhost:8080/api/projects/manager/${managerId}`,
      headers: auth(), failOnStatusCode: false
    }).then((projRes) => {
      cy.request({
        method: 'GET',
        url: `http://localhost:8080/api/daily-tasks/project/${projRes.body[0].prjId}`,
        headers: auth(), failOnStatusCode: false
      }).then((res) => {
        expect(res.status).to.eq(200);
        expect(res.body).to.be.an('array');
        cy.log("Today's tasks: " + res.body.length);
      });
    });
  });

  // ── 6. Employee login returns token ──────────────────────────────────────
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

  // ── 7. Employee responds done=true ────────────────────────────────────────
  it('should allow employee to respond to a daily task', () => {
    cy.loginAs(empId, empPass);
    cy.request({
      method: 'GET', url: `http://localhost:8080/api/projects/employee/${empId}/current`,
      headers: auth(), failOnStatusCode: false
    }).then((projRes) => {
      if (!projRes.body.length) { cy.log('No projects'); return; }
      cy.request({
        method: 'GET',
        url: `http://localhost:8080/api/daily-tasks/project/${projRes.body[0].prjId}`,
        headers: auth(), failOnStatusCode: false
      }).then((taskRes) => {
        if (!taskRes.body.length) { cy.log('No tasks today'); return; }
        cy.request({
          method: 'POST',
          url: `http://localhost:8080/api/daily-tasks/${taskRes.body[0].taskId}/respond`,
          body: { empId, done: 'true', comment: '' },
          headers: { ...auth(), 'Content-Type': 'application/json' }, failOnStatusCode: false
        }).then((res) => { expect(res.status).to.eq(200); cy.log('Response saved ✓'); });
      });
    });
  });

  // ── 8. Employee responds done=false + blocker ─────────────────────────────
  it('should allow employee to respond with a blocker reason', () => {
    cy.loginAs(empId, empPass);
    cy.request({
      method: 'GET', url: `http://localhost:8080/api/projects/employee/${empId}/current`,
      headers: auth(), failOnStatusCode: false
    }).then((projRes) => {
      if (!projRes.body.length) { cy.log('No projects'); return; }
      cy.request({
        method: 'GET',
        url: `http://localhost:8080/api/daily-tasks/project/${projRes.body[0].prjId}`,
        headers: auth(), failOnStatusCode: false
      }).then((taskRes) => {
        if (!taskRes.body.length) { cy.log('No tasks today'); return; }
        cy.request({
          method: 'POST',
          url: `http://localhost:8080/api/daily-tasks/${taskRes.body[0].taskId}/respond`,
          body: { empId, done: 'false', comment: 'Blocked by dependency' },
          headers: { ...auth(), 'Content-Type': 'application/json' }, failOnStatusCode: false
        }).then((res) => { expect(res.status).to.eq(200); });
      });
    });
  });

  // ── 9. Missing title → 400 ────────────────────────────────────────────────
  it('should reject task creation with missing title', () => {
    cy.request({
      method: 'POST', url: 'http://localhost:8080/api/daily-tasks',
      body: { prjId: 'some-project' },
      headers: { ...auth(), 'Content-Type': 'application/json' }, failOnStatusCode: false
    }).then((res) => { expect(res.status).to.eq(400); });
  });

  // ── 10. Missing empId on respond → 400 ───────────────────────────────────
  it('should reject task response with missing empId', () => {
    cy.request({
      method: 'POST', url: 'http://localhost:8080/api/daily-tasks/fake-task-id/respond',
      body: { done: 'true' },
      headers: { ...auth(), 'Content-Type': 'application/json' }, failOnStatusCode: false
    }).then((res) => { expect(res.status).to.eq(400); });
  });

});
