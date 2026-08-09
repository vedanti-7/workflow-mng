describe('Weekly Updates - API Tests', () => {

  const empId   = 'emp_tina';
  const empPass = 'T@123';
  const today   = new Date().toISOString().split('T')[0];

  beforeEach(() => cy.loginAs(empId, empPass));
  const auth = () => ({ Authorization: `Bearer ${Cypress.env('token')}` });

  // ── 1. Login returns token ────────────────────────────────────────────────
  it('should login employee via API', () => {
    cy.request({
      method: 'POST', url: 'http://localhost:8080/auth/login',
      body: { id: empId, password: empPass },
      headers: { 'Content-Type': 'application/json' }
    }).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body.id).to.eq(empId);
      expect(res.body.token).to.be.a('string').and.not.be.empty;
    });
  });

  // ── 2. Employee profile ───────────────────────────────────────────────────
  it('should fetch employee profile from backend', () => {
    cy.request({
      method: 'GET', url: `http://localhost:8080/employees/${empId}`,
      headers: auth()
    }).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body.id).to.eq(empId);
      expect(res.body.designation).to.exist;
    });
  });

  // ── 3. Employee has current projects ─────────────────────────────────────
  it('should have at least one current project', () => {
    cy.request({
      method: 'GET', url: `http://localhost:8080/api/projects/employee/${empId}/current`,
      headers: auth()
    }).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body).to.be.an('array').with.length.gte(1);
    });
  });

  // ── 4. Submit weekly update ───────────────────────────────────────────────
  it('should submit a weekly update to backend', () => {
    cy.request({
      method: 'GET', url: `http://localhost:8080/api/projects/employee/${empId}/current`,
      headers: auth()
    }).then((res) => {
      cy.request({
        method: 'POST',
        url: `http://localhost:8080/api/projects/${res.body[0].prjId}/weekly-update`,
        body: { empId, date: today, workDone: 'Cypress test: completed login module', progress: 60 },
        headers: { ...auth(), 'Content-Type': 'application/json' }
      }).then((u) => {
        expect(u.status).to.eq(200);
        expect(u.body.empId).to.eq(empId);
        expect(u.body.workDone).to.include('Cypress test');
      });
    });
  });

  // ── 5. Retrieve weekly logs ───────────────────────────────────────────────
  it('should retrieve weekly logs for the employee', () => {
    cy.request({
      method: 'GET', url: `http://localhost:8080/api/projects/employee/${empId}/current`,
      headers: auth()
    }).then((res) => {
      cy.request({
        method: 'GET',
        url: `http://localhost:8080/api/projects/${res.body[0].prjId}/weekly-logs/${empId}`,
        headers: auth()
      }).then((logs) => {
        expect(logs.status).to.eq(200);
        expect(logs.body).to.be.an('array').with.length.gte(1);
        expect(logs.body[0].work).to.exist;
      });
    });
  });

  // ── 6. Leave balance ─────────────────────────────────────────────────────
  it('should fetch leave balance for employee', () => {
    cy.request({
      method: 'GET', url: `http://localhost:8080/api/leaves/balance/${empId}`,
      headers: auth()
    }).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body.sick).to.exist;
      expect(res.body.casual).to.exist;
    });
  });

});
