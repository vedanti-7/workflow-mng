describe('Leave Applications - API Tests', () => {

  const empId       = 'emp_aman';
  const empPass     = 'Aman@123';
  const managerId   = 'mng_neeta';
  const managerPass = 'Neeta@123';

  const today    = new Date().toISOString().split('T')[0];
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

  // Log in as employee by default; tests that need manager scope call loginAs again
  beforeEach(() => cy.loginAs(empId, empPass));
  const auth = () => ({ Authorization: `Bearer ${Cypress.env('token')}` });

  // ── 1. Submit leave application ───────────────────────────────────────────
  it('should submit a leave application', () => {
    cy.fixture('sample.pdf', 'binary').then((pdfBinary) => {
      const blob = Cypress.Blob.binaryStringToBlob(pdfBinary, 'application/pdf');
      const form = new FormData();
      form.append('empId', empId);
      form.append('managerId', managerId);
      form.append('fromDate', today);
      form.append('toDate', tomorrow);
      form.append('reason', 'Cypress test leave');
      form.append('leaveType', 'Casual');
      form.append('document', blob, 'sample.pdf');

      cy.request({
        method: 'POST', url: 'http://localhost:8080/api/leaves/apply',
        body: form, headers: auth(), failOnStatusCode: false
      }).then((res) => {
        expect([200, 400]).to.include(res.status);
        cy.log(res.status === 200 ? 'Leave submitted ✓' : 'Limit reached: ' + res.body);
      });
    });
  });

  // ── 2. Leave balance ──────────────────────────────────────────────────────
  it('should fetch leave balance for employee', () => {
    cy.request({
      method: 'GET', url: `http://localhost:8080/api/leaves/balance/${empId}`,
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body).to.have.all.keys('sick', 'casual', 'emergency', 'wfh', 'monthlyTotal', 'yearlyTotal');
      cy.log(`Sick: ${res.body.sick.used}/${res.body.sick.max}`);
    });
  });

  // ── 3. All leaves for employee ────────────────────────────────────────────
  it('should fetch all leaves for employee', () => {
    cy.request({
      method: 'GET', url: `http://localhost:8080/api/leaves/employee/${empId}`,
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body).to.be.an('array');
      cy.log(`Total leaves: ${res.body.length}`);
    });
  });

  // ── 4. Manager fetches pending leaves ────────────────────────────────────
  it('should fetch pending leaves for manager', () => {
    cy.loginAs(managerId, managerPass);
    cy.request({
      method: 'GET',
      url: `http://localhost:8080/api/leaves/manager/${managerId}/pending`,
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body).to.be.an('array');
      res.body.forEach((l) => expect(l.status).to.eq('Pending'));
      cy.log(`Pending for manager: ${res.body.length}`);
    });
  });

  // ── 5. Manager approves a leave ───────────────────────────────────────────
  it('should allow manager to approve a pending leave', () => {
    cy.loginAs(managerId, managerPass);
    cy.request({
      method: 'GET',
      url: `http://localhost:8080/api/leaves/manager/${managerId}/pending`,
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      if (res.body.length === 0) { cy.log('No pending — skipping'); return; }
      cy.request({
        method: 'POST',
        url: `http://localhost:8080/api/leaves/${res.body[0].id}/decision`,
        body: { status: 'Approved' },
        headers: { ...auth(), 'Content-Type': 'application/json' }, failOnStatusCode: false
      }).then((d) => { expect(d.status).to.eq(200); cy.log('Approved ✓'); });
    });
  });

  // ── 6. Manager rejects a leave ────────────────────────────────────────────
  it('should allow manager to reject a pending leave', () => {
    cy.loginAs(managerId, managerPass);
    cy.request({
      method: 'GET',
      url: `http://localhost:8080/api/leaves/manager/${managerId}/pending`,
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      if (res.body.length === 0) { cy.log('No pending — skipping'); return; }
      cy.request({
        method: 'POST',
        url: `http://localhost:8080/api/leaves/${res.body[0].id}/decision`,
        body: { status: 'Rejected' },
        headers: { ...auth(), 'Content-Type': 'application/json' }, failOnStatusCode: false
      }).then((d) => { expect(d.status).to.eq(200); cy.log('Rejected ✓'); });
    });
  });

  // ── 7. Monthly leave history ──────────────────────────────────────────────
  it('should fetch monthly leave history for employee', () => {
    cy.request({
      method: 'GET', url: `http://localhost:8080/api/leaves/employee/${empId}/monthly`,
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body).to.be.an('array');
      cy.log(`Monthly leaves: ${res.body.length}`);
    });
  });

  // ── 8. Balance values non-negative ───────────────────────────────────────
  it('leave balance values are non-negative', () => {
    cy.request({
      method: 'GET', url: `http://localhost:8080/api/leaves/balance/${empId}`,
      headers: auth(), failOnStatusCode: false
    }).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body.sick.used).to.be.gte(0);
      expect(res.body.casual.used).to.be.gte(0);
      expect(res.body.wfh.used).to.be.gte(0);
      cy.log('All balance values non-negative ✓');
    });
  });

});
