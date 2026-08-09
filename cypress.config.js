const { defineConfig } = require("cypress");

module.exports = defineConfig({
  e2e: {
    baseUrl: 'http://localhost:4200',
    // Re-enabled so the cy.loginAs() custom command in support/e2e.js is available.
    supportFile: 'cypress/support/e2e.js',
    setupNodeEvents(on, config) {
      // placeholder for future plugins (DB seeding, reporting, etc.)
    },
  },
});
