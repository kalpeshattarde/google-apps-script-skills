/**
 * Unit tests for src/LeadUtils.gs (run: npm test).
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'LeadUtils.gs'), 'utf8'), ctx);

const QUOTED_E1 = '\n\nOn Mon, 2 Nov 2026 at 9:00 AM Alex Morgan | Example Studio <\nsender@example.com> wrote:\n' +
  '> hey,\n> will not take your time like other marketing stuff.\n> tell me a time where we can talk about the solution. even 5 minutes is enough.\n';

const classify = (body, extra) => ctx.classifyReply_(Object.assign({ from: 'Priya <priya@brand.in>', subject: 'Re: quick question', body: body }, extra)).intent;

test('negative replies are never read as interested', () => {
  ['Not interested, thanks.', 'no thanks', 'Thanks but no.', "We're all set for now.", 'Not right now, maybe later.',
    'Not looking for this at the moment', "I'll pass", 'We already have an in-house team for this.', 'No.', 'Nope', 'not interested at all']
    .forEach(body => assert.strictEqual(classify(body + QUOTED_E1), 'NO', body));
});

test('quoted original email does not make every reply "interested"', () => {
  assert.strictEqual(classify('Who is this?' + QUOTED_E1), 'GENERAL');
  assert.strictEqual(classify('Please explain what you mean by business OS.' + QUOTED_E1), 'GENERAL');
});

test('interested replies', () => {
  ['Sounds interesting, can we talk Thursday 3pm?', 'Tell me more', 'How much does this cost?', 'Yes, send me the details',
    'Call me on 98200 12345', "Sure, let's connect next week", 'Interested. Share your portfolio.', 'No problem, what time works for a call?']
    .forEach(body => assert.strictEqual(classify(body + QUOTED_E1), 'MORE', body));
});

test('unsubscribe requests', () => {
  ['Please remove me from your list', 'unsubscribe', 'Stop emailing me', "Don't contact us again", 'This is spam.']
    .forEach(body => assert.strictEqual(classify(body + QUOTED_E1), 'UNSUBSCRIBE', body));
});

test('bounces and auto-replies', () => {
  assert.strictEqual(ctx.classifyReply_({ from: 'Mail Delivery Subsystem <mailer-daemon@googlemail.com>', subject: 'Delivery Status Notification (Failure)', body: 'Address not found' }).intent, 'BOUNCED');
  assert.strictEqual(classify('I am out of office until Monday with limited access to email.'), 'AUTO_REPLY');
  assert.strictEqual(classify('Hi', { subject: 'Automatic reply: quick question' }), 'AUTO_REPLY');
  assert.strictEqual(ctx.classifyReply_({ from: 'support@brand.in', subject: 'Re: quick question', body: 'Thank you for contacting us. Your ticket #48213 has been created. Our team will get back to you within 24 hours.' }).intent, 'AUTO_REPLY');
  assert.strictEqual(ctx.classifyReply_({ from: 'care@brand.in', subject: 'Re: quick question', body: 'Thanks for reaching out! Our team will get back to you shortly.' }).intent, 'AUTO_REPLY');
  assert.strictEqual(ctx.classifyReply_({ from: 'noreply@brand.in', subject: 'Re: quick question', body: 'Yes sure' }).intent, 'AUTO_REPLY');
  // A person saying the same polite line is a human reply, not an auto-ack.
  assert.notStrictEqual(ctx.classifyReply_({ from: 'priya@brand.in', subject: 'Re: quick question', body: 'Thanks for reaching out, we will get back to you after our review.' }).intent, 'AUTO_REPLY');
});

test('stripQuotedReply_ keeps only the new text', () => {
  assert.strictEqual(ctx.stripQuotedReply_('Let us talk.' + QUOTED_E1), 'Let us talk.');
  assert.strictEqual(ctx.stripQuotedReply_('ok\n\nSent from my iPhone\n\n> old'), 'ok');
  assert.strictEqual(ctx.stripQuotedReply_('Sure.\r\n\r\nFrom: Alex\r\nSent: Monday\r\nSubject: x'), 'Sure.');
});

test('pickPrimaryEmail_ picks one usable address, preferring people over role inboxes', () => {
  assert.strictEqual(ctx.pickPrimaryEmail_('support@jewels-demo.com;info@jewels-demo.com;meera@jewels-demo.com'), 'meera@jewels-demo.com');
  assert.strictEqual(ctx.pickPrimaryEmail_('support@cloth-demo.com;hello@cloth-demo.com'), 'hello@cloth-demo.com');
  assert.strictEqual(ctx.pickPrimaryEmail_('info@foods-demo.in;consumercare@foods-demo.in'), 'info@foods-demo.in');
  assert.strictEqual(ctx.pickPrimaryEmail_('privacy@x.com;contact@x.com'), 'contact@x.com');
  assert.strictEqual(ctx.pickPrimaryEmail_('anita@poetry-demo.co.in;poetry-demo.co.inrekha@poetry-demo.co.in'), 'anita@poetry-demo.co.in');
  assert.strictEqual(ctx.pickPrimaryEmail_('Not listed'), '');
  assert.strictEqual(ctx.pickPrimaryEmail_(''), '');
  assert.strictEqual(ctx.pickPrimaryEmail_('INFO@Brand.IN'), 'info@brand.in');
});

test('normalizeWhatsAppNumber_ produces wa.me-ready numbers', () => {
  assert.strictEqual(ctx.normalizeWhatsAppNumber_('919800012345.0', 'India'), '919800012345');
  assert.strictEqual(ctx.normalizeWhatsAppNumber_('9800012345', 'India'), '919800012345');
  assert.strictEqual(ctx.normalizeWhatsAppNumber_('088500 00011', 'India'), '918850000011');
  assert.strictEqual(ctx.normalizeWhatsAppNumber_('+91 22 40000001 / 86555 00001', 'India'), '918655500001');
  assert.strictEqual(ctx.normalizeWhatsAppNumber_('+12345550101;+18005550199;+918697700001', 'India'), '918697700001');
  assert.strictEqual(ctx.normalizeWhatsAppNumber_('+61 2 9000 0001', 'Australia'), '61290000001');
  assert.strictEqual(ctx.normalizeWhatsAppNumber_('04 1234 5678', 'Australia'), '61412345678');
  assert.strictEqual(ctx.normalizeWhatsAppNumber_('050 100 0001', 'United Arab Emirates'), '971501000001');
  assert.strictEqual(ctx.normalizeWhatsAppNumber_('(602) 555-0100', 'United Arab Emirates'), '16025550100');
  assert.strictEqual(ctx.normalizeWhatsAppNumber_('Beau Leese', 'Australia'), '');
  assert.strictEqual(ctx.normalizeWhatsAppNumber_('-40629357', 'India'), '');
});

test('leadTimeZone_ times each lead to its city, else its country', () => {
  assert.strictEqual(ctx.leadTimeZone_('India', 'Noida Sector 27'), 'Asia/Kolkata');
  assert.strictEqual(ctx.leadTimeZone_('United Arab Emirates', 'Dubai'), 'Asia/Dubai');
  assert.strictEqual(ctx.leadTimeZone_('Australia', 'Perth'), 'Australia/Perth');
  assert.strictEqual(ctx.leadTimeZone_('Australia', 'Richmond'), 'Australia/Sydney', 'unknown suburb falls back to the country');
  assert.strictEqual(ctx.leadTimeZone_('United Arab Emirates', 'London'), 'Europe/London', 'a recognised city wins over the country tag');
  assert.strictEqual(ctx.leadTimeZone_(' AUSTRALIA ', ''), 'Australia/Sydney');
  assert.strictEqual(ctx.leadTimeZone_('Narnia', 'Cair Paravel'), '');
});

test('parseTimeOfDay_ reads the times people type; formatTimeOfDay_ writes them back', () => {
  const cases = { '10': 600, '10:00 AM': 600, '10:30': 630, '10:30 am': 630, '3 PM': 900, '3:00 p.m.': 900, '15:45': 945,
    '12 AM': 0, '12:00 PM': 720, '0': 0, '24': 1440, '24:00': 1440, 'Sat Dec 30 1899 09:15:00 GMT+0521 (India Standard Time)': 555 };
  Object.keys(cases).forEach(s => assert.strictEqual(ctx.parseTimeOfDay_(s), cases[s], s));
  ['', 'noon', '25', '10:75', '13 PM', '0 AM', 'abc'].forEach(s => assert.ok(Number.isNaN(ctx.parseTimeOfDay_(s)), 'rejects ' + s));
  assert.deepStrictEqual([600, 630, 900, 0, 720, 1440].map(ctx.formatTimeOfDay_), ['10:00 AM', '10:30 AM', '3:00 PM', '12:00 AM', '12:00 PM', '24:00']);
  [600, 945, 1440].forEach(m => assert.strictEqual(ctx.parseTimeOfDay_(ctx.formatTimeOfDay_(m)), m, 'round-trips ' + m));
});
