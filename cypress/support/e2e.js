// ***********************************************************
// cypress/support/e2e.js  — loaded before every spec
// ***********************************************************

/**
 * cy.loginAs(id, password)
 *
 * Logs in via the public /auth/login endpoint and stores the returned JWT
 * in Cypress.env('token').  Individual tests attach it as:
 *   headers: { Authorization: `Bearer ${Cypress.env('token')}` }
 *
 * Usage:
 *   beforeEach(() => cy.loginAs('mng_neeta', 'Neeta@123'));
 */
Cypress.Commands.add('loginAs', (id, password) => {
  cy.request({
    method: 'POST',
    url: 'http://localhost:8080/auth/login',
    body: { id, password },
    headers: { 'Content-Type': 'application/json' },
    failOnStatusCode: true
  }).then((res) => {
    Cypress.env('token', res.body.token);
    Cypress.env('loggedInUser', res.body);
  });
});
