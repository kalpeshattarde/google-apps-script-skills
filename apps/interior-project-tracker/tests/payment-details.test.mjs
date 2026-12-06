// The stage-payment message of AKcelerateHQ Interior Project & Payment Tracker (src/Code.gs) on in-memory fakes: it
// gives the studio's own bank and UPI details, or none, never details written into the app. Local, not live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;

test('stage payment message: the studio\'s own payment details, or none; never an account written into the app', () => {
  const env = loadGs(['src/Code.gs'], { activeUser: () => 'owner@example.com' });
  env.run('setupDatabase()');
  env.run('seedSampleData()');
  const api = (action, payload) => JSON.parse(J(env.run(`api(${J(action)}, ${J(payload || {})})`)));
  const milestone = JSON.parse(J(env.run("Db.all('Milestones')")))[0];
  const draft = () => {
    const r = api('interior.milestones.whatsappDraft', { milestoneId: milestone.id, id: milestone.id });
    assert.equal(r.ok, true, J(r.error));
    return r.data.message;
  };
  const none = draft();
  assert.doesNotMatch(none, /50200012345678|HDFC0001234|interiors@|hdfcbank/i, 'no account written into the app');
  assert.match(none, /we will send you our payment details/);
  env.run("PropertiesService.getScriptProperties().setProperty('BANK_PAYMENT_DETAILS', 'Bank: ICICI Bank\\nUPI: studio@okicici')");
  assert.match(draft(), /Payment transfer details:\nBank: ICICI Bank\nUPI: studio@okicici/);
});
