/**
 * Tests for copywriter.js (run: npm test).
 */
const test = require('node:test');
const assert = require('node:assert');
const { writeCopy, lintCopy, brandName, cleanPlace, storeProduct } = require('../lib/copywriter');

const LEADS = {
  store: { id: 'SPOT-1', company: 'Rakesh Apparels', country: 'India', website: 'https://zarvokids.com', category: 'Shopping', source: 'India Spotify Leads' },
  storeNoProduct: { id: 'SPOT-2', company: 'Grab Your Gadgets', country: 'India', website: 'https://zyntr9.in', category: 'Business And Industrial', source: 'India Spotify Leads' },
  realEstate: { id: 'LEAD-1', company: 'Navkar Real Estate Agency', country: 'India', city: 'Station Colony Rd, near Gandhi Nagar', category: 'Real estate agent', rating: 4.9, reviews: 226, source: 'Mumbai_Small_Business_Leads_Enriched.csv' },
  realEstateUae: { id: 'LEAD-2', company: 'Palm Crest Properties', firstName: 'Khalid', country: 'United Arab Emirates', city: 'Dubai', industry: 'Real estate', source: 'validated_leads.xlsx' },
  consulting: { id: 'LEAD-3', company: 'Orbit International Co', firstName: 'Faisal', country: 'United Arab Emirates', city: 'Phoenix', industry: 'Management consulting', source: 'validated_leads.xlsx' },
  recruitment: { id: 'LEAD-4', company: 'The Talent Bridge Group', firstName: 'Claire', country: 'Australia', city: 'Portland', industry: 'Staffing & recruiting' },
  ca: { id: 'LEAD-5', company: 'Shah & Co', country: 'India', category: 'Chartered accountant', rating: 4.7, reviews: 31 },
  movers: { id: 'LEAD-6', company: 'Quick Shift', country: 'India', icpSegment: 'Packers & movers', city: 'Andheri' },
  general: { id: 'LEAD-7', company: 'Acme', country: 'India', category: 'Law  Govt And Politics' },
  indiamart: { id: 'IM-1', company: 'Shree Valves', firstName: 'Ramesh', country: 'India', city: 'Ahmedabad',
    niche: 'Manufacturing, Industrial Machinery & Automation', source: 'IndiaMart' },
  indiamartAddressCity: { id: 'IM-2', company: 'Om Traders', country: 'India', city: 'Shop no 4, Station Road', source: 'IndiaMart' }
};

test('IndiaMart sellers get IndiaMart copy: where we found them, enquiry replies and quotation follow-ups', () => {
  const c = writeCopy(LEADS.indiamart);
  assert.strictEqual(c.segment, 'indiamart');
  assert.match(c.e1, /^hi Ramesh,|^hey Ramesh,/);
  assert.match(c.e1, /(came across Shree Valves on IndiaMart in Ahmedabad|found Shree Valves on IndiaMart while looking at suppliers in Ahmedabad)\./);
  assert.match(c.e1, /IndiaMart enquir/);
  assert.match(c.dm, /on IndiaMart/);
  // An address in the city field is never quoted back.
  assert.match(writeCopy(LEADS.indiamartAddressCity).e1, /(came across Om Traders on IndiaMart|found Om Traders on IndiaMart while looking at suppliers)\./);
});

test('every segment produces clean copy that passes the rules', () => {
  Object.keys(LEADS).forEach(k => {
    const c = writeCopy(LEADS[k]);
    assert.deepStrictEqual(lintCopy(c), [], k + ': ' + lintCopy(c).join('; '));
    ['subject', 'e1', 'bump', 'breakup', 'more', 'no', 'dm'].forEach(f => {
      assert.ok(c[f] && c[f].length > 10, k + '.' + f + ' is filled');
      assert.ok(!/[—–]/.test(c[f]), k + '.' + f + ' has no em/en dashes');
    });
    assert.ok(!/^\s*(i'm|i am|my name)/im.test(c.e1.split('\n\n')[1]), k + ': opens with them, not a self-introduction');
  });
});

test('openers use the most specific true detail', () => {
  assert.match(writeCopy(LEADS.store).e1, /came across zarvokids\.com while looking at kidswear brands online|found zarvokids\.com while going through kidswear stores online/);
  assert.match(writeCopy(LEADS.realEstate).e1, /226 reviews/);
  assert.match(writeCopy(LEADS.consulting).e1, /^h(i|ey) Faisal,/);
  assert.match(writeCopy(LEADS.movers).e1, /packers and movers in Andheri/);
});

test('email 1 rules out generic AI chatbots and offers a pilot before the ask', () => {
  Object.keys(LEADS).forEach(k => {
    const parts = writeCopy(LEADS[k]).e1.split('\n\n');
    const notChatbot = parts.findIndex(p => /AI (agent|chatbot)/.test(p));
    const pilot = parts.findIndex(p => /\bpilot\b/.test(p));
    const ask = parts.findIndex(p => /10 minute/.test(p));
    assert.ok(notChatbot > 1, k + ': has the "not another AI chatbot" line after the opener');
    assert.ok(pilot > notChatbot && ask > pilot, k + ': pilot offer comes after positioning and before the ask');
  });
});

test('the "want to know more" reply follows through on the pilot, without calling it free', () => {
  Object.keys(LEADS).forEach(k => {
    const c = writeCopy(LEADS[k]);
    assert.match(c.more, /2\. i build a pilot on your real workflow/, k);
    assert.ok(!/\bfree\b/i.test(c.e1 + c.more), k + ': the pilot is never called free');
  });
});

test('store copy uses the store brand, not the GST legal name', () => {
  const c = writeCopy(LEADS.store);
  assert.strictEqual(c.brand, 'zarvokids');
  assert.ok(!/Rakesh/.test(c.e1 + c.bump + c.breakup));
  assert.strictEqual(brandName('Saffron Spoons', 'saffronspoons.com', true), 'Saffron Spoons');
  assert.strictEqual(brandName('ZYNTR9 - Maximize the Performance', 'zyntr9.in', true), 'ZYNTR9');
});

test('real estate copy names the right portals per country', () => {
  const india = writeCopy(LEADS.realEstate);
  const uae = writeCopy(LEADS.realEstateUae);
  assert.ok(/99acres/.test(india.e1) || /portal leads/.test(india.dm));
  assert.ok(/Bayut, Property Finder/.test(uae.e1), uae.e1);
});

test('street addresses never appear as a city', () => {
  assert.strictEqual(cleanPlace('1st Floor, Rajshree Plaza, L.B.S Marg'), '');
  assert.strictEqual(cleanPlace('Shop no 2'), '');
  assert.strictEqual(cleanPlace('Mumbai'), 'Mumbai');
  assert.ok(!/Station Colony/.test(writeCopy(LEADS.realEstate).e1));
});

test('product detection avoids false matches', () => {
  assert.strictEqual(storeProduct('softwarecentral.in', '', ''), '');
  assert.strictEqual(storeProduct('teamwearhub.com', '', ''), 'clothing');
  assert.strictEqual(storeProduct('managementgurus.in', 'Management Gurus', ''), '');
  assert.strictEqual(storeProduct('velvetfume.com', '', ''), 'fragrance');
});

test('copy is deterministic per lead and varies across leads', () => {
  assert.strictEqual(writeCopy(LEADS.store).e1, writeCopy(LEADS.store).e1);
  const variants = new Set();
  for (let i = 0; i < 40; i++) {
    const c = writeCopy(Object.assign({}, LEADS.store, { id: 'SPOT-' + i }));
    variants.add(c.e1.split('\n\n').slice(1, 5).join('|'));
  }
  assert.ok(variants.size >= 6, 'expected several wordings, got ' + variants.size);
});

test('lint catches AI-sounding phrases', () => {
  const c = writeCopy(LEADS.general);
  assert.ok(lintCopy(Object.assign({}, c, { e1: c.e1 + '\n\ni hope this email finds you well — let us leverage synergies.' })).length >= 3);
});
