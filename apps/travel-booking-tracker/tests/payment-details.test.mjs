// The payment reminder of AKcelerateHQ Travel Enquiry & Booking Tracker (src/Code.gs) on in-memory fakes: it gives
// the agency's own bank and UPI details, or none, never details written into the app. Local verification, not live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;

test('payment reminder: the agency\'s own payment details, or none; never an account written into the app', () => {
  const env = loadGs(['src/Code.gs'], { activeUser: () => 'owner@example.com' });
  env.run('setupDatabase()');
  env.run('seedSampleData()');
  const api = (action, payload) => JSON.parse(J(env.run(`api(${J(action)}, ${J(payload || {})})`)));
  const payment = JSON.parse(J(env.run("Db.all('Payments')")))[0];
  const draft = () => {
    const r = api('travel.payments.whatsappDraft', { paymentId: payment.id });
    assert.equal(r.ok, true, J(r.error));
    return r.data.text;
  };
  const none = draft();
  assert.doesNotMatch(none, /50200088991122|HDFC0001234|travelagency@|hdfcbank/i, 'no account written into the app');
  assert.match(none, /we will send you our payment details/);
  env.run("PropertiesService.getScriptProperties().setProperty('BANK_PAYMENT_DETAILS', 'Bank: Axis Bank\\nA/C: 912010000000001\\nUPI: wanderlust@okaxis')");
  const set = draft();
  assert.match(set, /• Bank: Axis Bank\n• A\/C: 912010000000001\n• UPI: wanderlust@okaxis/);
});
