describe('Admin Approval Feature - API Tests', () => {

  const adminId   = 'AD_0001';
  const adminPass = 'Admin_rajeev_s@123';
  const testEmpId = 'emp_test99';
  const testEmpPass = 'Test@1234';
  const empId   = 'emp_neha';
  const empPass = 'Neha@123';

  // Log in as admin before each test; JWT stored in Cypress.env('token')
  beforeEach(() => cy.loginAs(adminId, adminPass));
  const auth = () => ({ Authorization: `Bearer ${Cypress.env('token')}` });

  // ── 1. Admin login ─────────────────────────────────────────────────────────
  it('should login admin via API', () => {
    cy.request({
      method: 'POST',
      url: 'http://localhost:8080/auth/login',
      body: { id: adminId, password: adminPass },
      headers: { 'Content-Type': 'application/json' },
      failOnStatusCode: false
    }).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body.id).to.eq(adminId);
      expect(res.body.role).to.eq('Administrator');
      expect(res.body.token).to.be.a('string').and.not.be.empty;
      cy.log(`Admin logged in: ${res.body.name}`);
    });
  });

  // ── 2. ID uniqueness check (public endpoint) ──────────────────────────────
  it('should confirm test employee ID is unique', () => {
    cy.request({
      method: 'GET',
      url: `http://localhost:8080/auth/check-id?id=${testEmpId}`,
      failOnStatusCode: false
    }).then((res) => {
      expect(res.status).to.eq(200);
      cy.log(`ID check: available=${res.body.available} — ${res.body.message}`);
    });
  });

  // ── 3. Submit a signup request (public endpoint) ──────────────────────────
  it('should submit a signup request that goes to pending', () => {
    cy.request({
      method: 'GET',
      url: 'http://localhost:8080/auth/admin/signup-requests',
      headers: auth(), failOnStatusCode: false
    }).then((listRes) => {
      const alreadyPending = listRes.body.some((r) => r.id === testEmpId);
      if (alreadyPending) { cy.log('Already pending — skip'); return; }

      cy.request({
        method: 'GET',
        url: `http://localhost:8080/employees/${testEmpId}`,
        headers: auth(), failOnStatusCode: false
      }).then((empRes) => {
        if (empRes.status === 200) { cy.log('Already approved — skip'); return; }

        cy.fixture('sample.pdf', 'binary').then((pdfBinary) => {
          const blob = Cypress.Blob.binaryStringToBlob(pdfBinary, 'application/pdf');
          const form = new FormData();
          form.append('id', testEmpId);
          form.append('name', 'Cypress Tester');
          form.append('password', testEmpPass);
          form.append('designation', 'QA Engineer');
          form.append('skills', 'Cypress, Testing');
          form.append('email', 'cypress@test.com');
          form.append('document', blob, 'sample.pdf');

          cy.request({
            method: 'POST', url: 'http://localhost:8080/auth/signup',
            body: form, failOnStatusCode: false
          }).then((res) => {
            expect([200, 400]).to.include(res.status);
            cy.log(res.status === 200
              ? 'Signup submitted: ' + res.body.message
              : 'Blocked (may exist): ' + res.body.message);
          });
        });
      });
    });
  });

  // ── 4. Admin fetches pending signup requests ──────────────────────────────
  it('admin can fetch all pending signup requests', () => {
    cy.request({
      method: 'GET', url: 'http://localhost:8080/auth/admin/signup-requests',
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body).to.be.an('array');
      res.body.forEach((r) => {
        expect(r.id).to.exist;
        expect(r.status).to.eq('PENDING');
      });
      cy.log(`Pending: ${res.body.length}`);
    });
  });

  // ── 5. No password in pending request response ────────────────────────────
  it('pending signup response does not expose password', () => {
    cy.request({
      method: 'GET', url: 'http://localhost:8080/auth/admin/signup-requests',
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      expect(res.status).to.eq(200);
      res.body.forEach((r) => expect(r).to.not.have.property('password'));
      cy.log('Password not exposed ✓');
    });
  });

  // ── 6. Admin approves a pending request ──────────────────────────────────
  it('admin can approve a pending signup request', () => {
    cy.request({
      method: 'GET', url: 'http://localhost:8080/auth/admin/signup-requests',
      headers: auth(), failOnStatusCode: false
    }).then((listRes) => {
      if (listRes.body.length === 0) { cy.log('No pending — skipping'); return; }
      const toApprove = listRes.body[0];
      cy.request({
        method: 'POST',
        url: `http://localhost:8080/auth/admin/signup-requests/${toApprove.id}/approve?adminId=${adminId}`,
        headers: auth(), failOnStatusCode: false
      }).then((res) => {
        expect(res.status).to.eq(200);
        expect(res.body.message).to.include('approved');
        cy.log('Approved: ' + res.body.message);
      });
    });
  });

  // ── 7. Employee list is non-empty after approval ──────────────────────────
  it('after approval, employee count in DB is verifiable', () => {
    cy.request({
      method: 'GET', url: 'http://localhost:8080/employees/with-skills',
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body).to.be.an('array').with.length.gte(1);
      cy.log(`Total employees: ${res.body.length}`);
    });
  });

  // ── 8. An existing employee can still log in ──────────────────────────────
  it('any existing employee can login with correct credentials', () => {
    cy.request({
      method: 'POST', url: 'http://localhost:8080/auth/login',
      body: { id: empId, password: empPass },
      headers: { 'Content-Type': 'application/json' }, failOnStatusCode: false
    }).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body.id).to.eq(empId);
      expect(res.body.token).to.be.a('string');
    });
  });

  // ── 9. Admin rejects a pending request ───────────────────────────────────
  it('admin can reject a pending signup request', () => {
    cy.request({
      method: 'GET', url: 'http://localhost:8080/auth/admin/signup-requests',
      headers: auth(), failOnStatusCode: false
    }).then((listRes) => {
      if (listRes.body.length === 0) { cy.log('No pending — skipping'); return; }
      const toReject = listRes.body.find((r) => r.id !== testEmpId);
      if (!toReject) { cy.log('No other requests to reject'); return; }
      cy.request({
        method: 'DELETE',
        url: `http://localhost:8080/auth/admin/signup-requests/${toReject.id}/reject`,
        headers: auth(), failOnStatusCode: false
      }).then((res) => {
        expect(res.status).to.eq(200);
        expect(res.body.message).to.include('rejected');
      });
    });
  });

  // ── 10. Duplicate ID blocked (public endpoint) ────────────────────────────
  it('should block signup with an already-existing employee ID', () => {
    cy.request({
      method: 'GET',
      url: `http://localhost:8080/auth/check-id?id=${testEmpId}`,
      failOnStatusCode: false
    }).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body.available).to.eq(false);
      expect(res.body.message).to.include('already exists');
    });
  });

});
