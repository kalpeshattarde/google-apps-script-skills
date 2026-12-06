/**
 * copywriter.js — Writes every outreach message for a lead (Email 1, Bump, Breakup, the two reply
 * branches and the Cold DM) from the researched lead row.
 *
 * Style rules (enforced by lintCopy):
 *   - Lead with something specific about THEM (their store + product line, or their Google rating),
 *     never a self-introduction.
 *   - One plain question about one real problem. No invented statistics.
 *   - One line saying this isn't another generic AI agent / chatbot pitch.
 *   - One sentence on what gets built, in normal words ("orders land in a Google Sheet"), no jargon.
 *   - An offer to build a pilot on their real workflow first, then a low-pressure ask.
 *     Email 1 stays under ~135 words; the Bump is two lines.
 *   - No em/en dashes or stock AI phrases. Each segment has 2–3 variants per line, picked
 *     deterministically per lead, so a day's sends don't all read the same.
 */

const SIGNATURE = 'Alex Morgan\nexample.com';

// ---------- small helpers ----------

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic pick so the same lead always gets the same wording. */
function pick(list, leadId, salt) {
  return list[hash(String(leadId) + ':' + salt) % list.length];
}

function fill(template, vars) {
  return template.replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined ? m : vars[k]));
}

function domainOf(website) {
  const host = String(website || '').trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').split(/[/?#]/)[0].toLowerCase();
  if (!host || !/\.[a-z]{2,}$/.test(host) || /google\.|goo\.gl|facebook\.|instagram\.|linkedin\.|justdial|indiamart|wa\.me/.test(host)) return '';
  return host;
}

const ADDRESS_LIKE = /\d|,|\b(shop|plot|floor|no|unit|bldg|building|wing|sector|opp|near|road|rd|marg|mar|lane|ln|mall|complex|plaza|arcade|apartments?|house|tower|society|chs|ground|station|stat|cinema|centre|center|off|block|park|galaxy|dmart|d-mart|ext|residency|chambers?|heights|enclave|below|above|behind|opposite)\b/i;

/** A city worth naming in an email, or '' when the scraped value is really a street address. */
function cleanPlace(city) {
  const c = String(city || '').trim();
  if (!c || ADDRESS_LIKE.test(c) || c.split(/\s+/).length > 3) return '';
  return c;
}

const LEGAL_WORDS = /\b(pvt|private|ltd|limited|llp|inc|enterprises?|industries|traders|trading|exports?|impex|international|ventures|solutions|services|apparels?|textiles?|retail)\b/i;

/** Brand name to use in copy: the store's own brand rather than its GST legal name. */
function brandName(company, domain, isStore) {
  let name = String(company || '').split(/\s+[-|:–—]\s+/)[0].replace(/\s+/g, ' ').trim();
  const label = domain ? domain.split('.')[0] : '';
  const compact = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!name || name.toLowerCase() === 'your team') return label || 'your team';
  if (isStore && label) {
    const a = compact(name);
    const overlap = a && (label.indexOf(a) !== -1 || a.indexOf(label) !== -1 || a.slice(0, 5) === label.slice(0, 5));
    if (!overlap || LEGAL_WORDS.test(name)) return label;
  }
  if (name.length > 40) name = name.split(' ').slice(0, 4).join(' ');
  return name;
}

// ---------- what an online store sells ----------

const PRODUCT_RULES = [
  [/kid|baby|toddler|infant|bachche/, 'kidswear'],
  [/fume|scent|perfume|fragrance|attar|aroma|\boud/, 'fragrance'],
  [/jewel|\bgem|silver|gold|diamond|ornament|kundan/, 'jewellery'],
  [/shoe|footwear|sneaker|chappal|slipper|sandal/, 'footwear'],
  [/cloth|apparel|(?<!soft|hard|firm)wear|couture|fashion|shirt|dress|saree|\bsari|ethnic|garment|denim|kurta|stitch|fabric/, 'clothing'],
  [/skincare|beauty|glow|cosmetic|derma|haircare|soap|ayurved|herbal/, 'skincare'],
  [/pickle|spice|masala|snack|sweet|mithai|food|bake|cookie|choco|honey|ghee|millet|dryfruit|dry fruit/, 'food'],
  [/(^|[^s])tea(?!m)|chai|coffee|brew|roast/, 'tea and coffee'],
  [/furnitur|decor|homeliving|linen|lamp/, 'home decor'],
  [/fitness|\bgym|protein|supplement|nutri|yoga/, 'fitness'],
  [/gadget|electronic|audio|charger/, 'gadget'],
  [/\btoys?\b|toys|puzzle/, 'toy'],
  [/\bbags?\b|bags|leather|wallet|luggage/, 'bags and accessories'],
  [/\bpets?\b|petshop|petcare|\bdogs?\b|\bpaws?\b/, 'pet'],
  [/books|stationer/, 'stationery'],
  [/artisan|craft|handmade|gifts?\b|gifting/, 'gifting']
];

const STORE_CATEGORY_PRODUCTS = {
  'style and fashion': 'fashion',
  'food and drink': 'food',
  'home and garden': 'home and living',
  'health and fitness': 'wellness',
  'sports': 'sports',
  'art and entertainment': 'gifting',
  'hobbies and interests': 'hobby'
};

function storeProduct(domain, company, category) {
  const hay = (String(domain).split('.')[0] + ' ' + String(company)).toLowerCase();
  for (let i = 0; i < PRODUCT_RULES.length; i++) {
    if (PRODUCT_RULES[i][0].test(hay)) return PRODUCT_RULES[i][1];
  }
  return STORE_CATEGORY_PRODUCTS[String(category || '').toLowerCase().replace(/\s+/g, ' ').trim()] || '';
}

// ---------- segments ----------

const PORTALS = {
  'India': '99acres, MagicBricks or a Meta ad',
  'United Arab Emirates': 'Bayut, Property Finder or a Meta ad',
  'Australia': 'realestate.com.au, Domain or a Meta ad'
};

/**
 * Each segment: plural (for "while looking at …"), pains (Email 1 question), offers (what gets built),
 * short (problem in 3–6 words for follow-ups), subjects, and the DM question/offer.
 */
const SEGMENTS = {
  store: {
    plural: 'online stores',
    pains: [
      'quick question: who replies to the order confirmations and "where is my order?" messages on WhatsApp right now? once orders pick up, that becomes someone\'s whole day.',
      'how are COD confirmations and delivery updates handled right now? if someone is copying order details into WhatsApp by hand, that\'s the part i\'d take off your plate.'
    ],
    offers: [
      'i build simple automations for online stores. every order lands in a Google Sheet, and customers get their confirmation, COD check and tracking on WhatsApp without anyone typing it.',
      'i set up a flow where new orders drop into a Google Sheet and WhatsApp confirmations, COD checks and tracking updates go out on their own. nothing new for your team to learn.'
    ],
    short: 'the WhatsApp order updates',
    subjects: ['{brand} orders', 'order updates on whatsapp', 'quick question about {brand}'],
    dmQ: 'who handles the order confirmation and "where is my order?" messages on WhatsApp for you',
    dmOffer: 'i automate that straight from a Google Sheet'
  },
  real_estate: {
    plural: 'real estate agencies',
    pains: [
      'how fast does a new lead from {portals} get a reply right now? the agent who calls back first usually gets the site visit.',
      'when an enquiry comes in from {portals}, how long until someone actually calls? most buyers go with whoever answers first.'
    ],
    offers: [
      'i build a setup where every new enquiry lands in one sheet, gets a WhatsApp reply within a minute and goes straight to the right agent. site visit reminders go out on their own.',
      'i set up instant WhatsApp replies for every new enquiry, automatic assignment to an agent, and site visit reminders, all running from one Google Sheet.'
    ],
    short: 'reply times on new enquiries',
    subjects: ['{brand} enquiries', 'new lead reply time', 'quick question about {brand}'],
    dmQ: 'how fast do new portal leads get a reply right now',
    dmOffer: 'i set up instant WhatsApp replies and agent assignment from one sheet'
  },
  interior: {
    plural: 'interior studios',
    pains: [
      'how are quotes and client approvals handled right now? when it\'s Word files, WhatsApp threads and a payment sheet, some project is always waiting on someone.',
      'how long does it take to send a client a quote today, and who chases the stage payments? that\'s usually where an interior studio\'s week disappears.'
    ],
    offers: [
      'i build a small system on Google Sheets. quotes go out from a template in a couple of minutes, approvals and stage payments get chased automatically, and every project\'s status sits in one place.',
      'i set up quote templates, automatic payment reminders and a single project tracker on Google Sheets, so nothing depends on someone remembering.'
    ],
    short: 'quotes and stage-payment follow-ups',
    subjects: ['{brand} quotes', 'quotation follow-ups', 'quick question about {brand}'],
    dmQ: 'how long does sending a quote and chasing stage payments take you each week',
    dmOffer: 'i automate both from a Google Sheet'
  },
  recruitment: {
    plural: 'recruitment firms',
    pains: [
      'where does candidate status live right now? if it\'s spread across a few sheets and WhatsApp, interview reminders and client updates are probably eating hours every week.',
      'how do you keep track of which candidate is at which stage, for which client? that usually ends up in three different sheets and a lot of follow-up messages.'
    ],
    offers: [
      'i build pipelines on Google Sheets. candidates move through stages in one place, interview reminders go out on WhatsApp and email automatically, and placement invoices come off the same data.',
      'i set up one candidate pipeline with automatic interview reminders and client updates on WhatsApp and email, without paying for ATS seats.'
    ],
    short: 'candidate tracking and interview reminders',
    subjects: ['{brand} candidate tracking', 'interview reminders', 'quick question about {brand}'],
    dmQ: 'where does candidate status live for you right now',
    dmOffer: 'i build pipelines with automatic interview reminders on WhatsApp'
  },
  marketing_agency: {
    plural: 'marketing agencies',
    pains: [
      'how do leads from your own website and ads get followed up right now? agencies generate leads for clients all day and often have no time to chase their own.',
      'who follows up on {brand}\'s own enquiries and sent proposals? that\'s usually the first thing to slip when client work gets busy.'
    ],
    offers: [
      'i set up a simple pipeline on Google Sheets. every enquiry is captured, gets a reply straight away, and follow-ups and proposal reminders go out on their own. no CRM seat fees.',
      'i build lightweight lead pipelines where enquiries are captured automatically, answered within a minute and followed up without anyone remembering to do it.'
    ],
    short: 'follow-ups on your own leads',
    subjects: ['{brand}\'s own leads', 'proposal follow-ups', 'quick question about {brand}'],
    dmQ: 'who follows up on your agency\'s own enquiries and proposals',
    dmOffer: 'i build pipelines that do it automatically'
  },
  consulting: {
    plural: 'consulting firms',
    pains: [
      'where do new enquiries and client follow-ups live right now? for a lot of small firms it\'s an inbox plus a couple of spreadsheets, and things slip through.',
      'how do you keep track of follow-ups, renewals and pending payments across clients? that\'s usually a spreadsheet someone updates when they remember.'
    ],
    offers: [
      'i build lightweight CRMs on Google Sheets. enquiries land in one place, follow-up and renewal reminders go out on their own, and payments are tracked in the same sheet. no per-seat fees.',
      'i set up one Google Sheet that captures every enquiry, reminds you (and the client) about follow-ups and renewals, and shows what\'s still unpaid.'
    ],
    short: 'client follow-ups',
    subjects: ['{brand} follow-ups', 'client follow-ups', 'quick question about {brand}'],
    dmQ: 'where do client follow-ups and renewals live for you right now',
    dmOffer: 'i build simple CRMs on Google Sheets that handle the reminders'
  },
  accounting: {
    plural: 'CA practices',
    pains: [
      'how do you chase clients for documents before filing deadlines right now? for most practices that\'s a lot of WhatsApp messages sent one by one.',
      'how much time goes into reminding clients about pending documents and fees each month? that\'s usually the most repetitive part of a CA practice.'
    ],
    offers: [
      'i build a tracker on Google Sheets that sends document reminders on WhatsApp and email automatically, shows who is pending what, and flags deadlines early.',
      'i set up automatic WhatsApp and email reminders for pending documents and fees, all driven from one client sheet.'
    ],
    short: 'document reminders for clients',
    subjects: ['document reminders', '{brand} filing deadlines', 'quick question about {brand}'],
    dmQ: 'how do you chase clients for documents before deadlines',
    dmOffer: 'i automate those reminders on WhatsApp from one sheet'
  },
  education: {
    plural: 'coaching institutes',
    pains: [
      'how quickly does a new course enquiry get a reply right now? students and parents usually go with whoever answers first.',
      'what happens to an enquiry that comes in late in the evening? and who sends the fee reminders each month?'
    ],
    offers: [
      'i build a setup where every enquiry gets a WhatsApp reply within a minute, follow-ups happen on their own, and fee reminders go out automatically from one sheet.',
      'i set up instant WhatsApp replies to enquiries, automatic follow-ups and monthly fee reminders, all from a Google Sheet your team already knows.'
    ],
    short: 'enquiry follow-ups and fee reminders',
    subjects: ['{brand} enquiries', 'fee reminders', 'quick question about {brand}'],
    dmQ: 'how fast do new course enquiries get a reply right now',
    dmOffer: 'i set up instant WhatsApp replies and fee reminders from one sheet'
  },
  events_travel: {
    plural: 'travel and event companies',
    pains: [
      'how do you keep track of enquiries, quotes and advance payments right now? in peak season that\'s usually where bookings slip.',
      'how quickly does a new enquiry get a quote, and who chases the advance payment? that\'s where most bookings are won or lost.'
    ],
    offers: [
      'i build a simple system on Google Sheets. every enquiry is captured and answered fast, quotes go out from a template, and payment reminders are sent automatically.',
      'i set up instant replies to new enquiries, quote templates and automatic payment reminders, all running from one Google Sheet.'
    ],
    short: 'enquiry and payment follow-ups',
    subjects: ['{brand} bookings', 'enquiry follow-ups', 'quick question about {brand}'],
    dmQ: 'how quickly do new enquiries get a quote right now',
    dmOffer: 'i automate replies, quotes and payment reminders from one sheet'
  },
  healthcare: {
    plural: 'clinics and wellness studios',
    pains: [
      'how are appointment reminders handled right now? no-shows usually come down to nobody confirming the day before.',
      'who confirms appointments and follows up with patients who don\'t turn up? that\'s a lot of calls when it\'s done by hand.'
    ],
    offers: [
      'i set up automatic WhatsApp confirmations and reminders straight from your appointment sheet, plus a simple intake form that fills the patient register for you.',
      'i build automatic appointment confirmations and reminders on WhatsApp, driven from the sheet or calendar you already use.'
    ],
    short: 'appointment reminders',
    subjects: ['appointment reminders', '{brand} no-shows', 'quick question about {brand}'],
    dmQ: 'how are appointment reminders handled right now',
    dmOffer: 'i automate confirmations and reminders on WhatsApp'
  },
  software: {
    plural: 'software teams',
    pains: [
      'how are inbound leads and trial sign-ups followed up right now? on small teams that usually sits with whoever has time that week.',
      'what happens to a demo request that comes in on a busy day? the first reply usually decides whether it turns into a deal.'
    ],
    offers: [
      'i build a simple pipeline on Google Sheets. every lead is captured, gets a reply straight away and is followed up automatically, with a view of where each deal stands.',
      'i set up automatic capture, instant replies and follow-up reminders for inbound leads, all visible in one Google Sheet.'
    ],
    short: 'inbound lead follow-ups',
    subjects: ['{brand} inbound leads', 'lead follow-ups', 'quick question about {brand}'],
    dmQ: 'how are inbound leads and demo requests followed up right now',
    dmOffer: 'i automate capture, replies and follow-ups from one sheet'
  },
  indiamart: {
    plural: 'IndiaMart suppliers',
    pains: [
      'when a buyer enquiry comes in on IndiaMart, how fast does someone call back with a quote? buyers usually go with the first supplier who answers.',
      'who follows up on IndiaMart enquiries and sent quotations right now? a lot of those deals quietly die in missed calls and WhatsApp chats.'
    ],
    offers: [
      'i build a setup where every IndiaMart enquiry lands in one Google Sheet, gets a WhatsApp reply within a minute, and quotation follow-ups go out on their own until the buyer answers.',
      'i set up instant WhatsApp replies to new enquiries, a quick quotation template and automatic follow-ups, all running from one Google Sheet your team already knows.'
    ],
    short: 'enquiry replies and quotation follow-ups',
    subjects: ['{brand} enquiries', 'indiamart enquiries', 'quick question about {brand}'],
    dmQ: 'how fast do new IndiaMart enquiries get a reply and a quote from you',
    dmOffer: 'i automate the reply, the quote and the follow-ups from one sheet'
  },
  general: {
    plural: 'growing businesses',
    pains: [
      'how much of the team\'s week goes into copying details between WhatsApp, email and spreadsheets? that\'s usually the easiest time to win back.',
      'is there a task at {brand} that someone does by hand every single day, like updating a sheet or sending the same WhatsApp message? that\'s usually where i start.'
    ],
    offers: [
      'i build small automations on Google Sheets and WhatsApp that move that information on their own, so nobody has to retype anything.',
      'i connect the tools you already use, like forms, sheets, WhatsApp and email, so those updates happen automatically.'
    ],
    short: 'the manual data entry',
    subjects: ['quick question about {brand}', 'manual work at {brand}', '{brand}'],
    dmQ: 'how much of your team\'s week goes into copying details between WhatsApp and spreadsheets',
    dmOffer: 'i build small automations that do it for you'
  }
};

const SEGMENT_RULES = [
  ['real_estate', /real ?estate|realt|property|broker/],
  ['interior', /interior|architect|design studio|architecture/],
  ['recruitment', /recruit|staffing|placement|human resources|\bhr\b/],
  ['marketing_agency', /marketing|advertis|digital agency|media agency|branding|\bseo\b/],
  ['accounting', /chartered accountant|accounting|\bca\b|tax|audit|bookkeep/],
  ['education', /educat|coaching|tuition|tutor|training|institute|academy|school/],
  ['events_travel', /event|wedding|travel|tourism|tour|packers|movers/],
  ['healthcare', /clinic|physio|health|hospital|dental|wellness|fitness/],
  ['software', /software|saas|b2b startup|information technology|it services/],
  ['consulting', /consult|smb service|agency|b2b services|immigration|market research/]
];

function segmentHay(lead) {
  return [lead.category, lead.industry, lead.icpSegment, lead.mapsType, lead.niche].join(' ').toLowerCase();
}

/** How to name their peer group in "came across X while looking at …". */
function pluralFor(segKey, hay) {
  if (/packers|movers/.test(hay)) return 'packers and movers';
  if (/wedding|event/.test(hay)) return 'event companies';
  if (/travel|tour/.test(hay)) return 'travel agencies';
  if (/fitness|gym|yoga/.test(hay)) return 'fitness studios';
  if (/immigration/.test(hay)) return 'immigration consultants';
  if (/school|academy/.test(hay)) return 'academies';
  return SEGMENTS[segKey].plural;
}

function segmentOf(lead, isStore) {
  if (isStore) return 'store';
  if (/indiamart/i.test(String(lead.source || ''))) return 'indiamart';
  const hay = segmentHay(lead);
  if (/e-commerce|ecommerce|online seller|retail|shopping/.test(hay)) return 'store';
  for (let i = 0; i < SEGMENT_RULES.length; i++) {
    if (SEGMENT_RULES[i][1].test(hay)) return SEGMENT_RULES[i][0];
  }
  return 'general';
}

// ---------- assembling the messages ----------

/**
 * @param {Object} lead  normalised fields: id, company, firstName, country, city, website, category, industry,
 *                       icpSegment, mapsType, niche, rating, reviews, source
 * @return {{segment, brand, opener, subject, e1, bump, breakup, more, no, dm}}
 */
function writeCopy(lead) {
  const id = String(lead.id || lead.company || 'lead');
  const domain = domainOf(lead.website);
  const isStore = /spotify/i.test(String(lead.source || '')) && !!domain;
  const segKey = segmentOf(lead, isStore);
  const seg = SEGMENTS[segKey];
  const brand = brandName(lead.company, domain, segKey === 'store');
  const name = String(lead.firstName || '').trim();
  const place = cleanPlace(lead.city);
  const rating = Number(lead.rating);
  const reviews = Number(lead.reviews);
  const vars = { brand: brand, portals: PORTALS[lead.country] || 'a property portal or a Meta ad' };

  // Opener: the most specific true thing we know about them.
  let opener;
  if (segKey === 'store' && domain) {
    const product = storeProduct(domain, lead.company, lead.category);
    const market = lead.country === 'India' ? 'Indian' : '';
    opener = product
      ? pick(['came across {domain} while looking at {product} brands online.', 'found {domain} while going through {product} stores online.'], id, 'open')
      : pick(['came across {domain} while looking at {market} D2C brands.', 'found {domain} while going through {market} online stores.'], id, 'open');
    opener = fill(opener, { domain: domain, product: product, market: market }).replace(/\s+/g, ' ').replace(' .', '.');
  } else if (segKey === 'indiamart') {
    // IndiaMart's "sell interest" field is too often a sentence, a slogan or the company name to quote back to them,
    // so the opener sticks to what's certain: where we found them.
    const where = place ? ' in ' + place : '';
    opener = fill(pick(['came across {brand} on IndiaMart{where}.', 'found {brand} on IndiaMart while looking at suppliers{where}.'], id, 'open'),
      { brand: brand, where: where });
  } else if (reviews > 5 && rating > 0) {
    opener = fill(pick(['saw {brand} has {reviews} reviews on Google with a {rating}★ average.', 'saw {brand} on Google Maps. {reviews} reviews at {rating}★, so plenty of people are finding you.'], id, 'open'),
      { brand: brand, reviews: reviews, rating: rating });
  } else {
    opener = fill('came across {brand} while looking at {plural}{where}.', { brand: brand, plural: pluralFor(segKey, segmentHay(lead)), where: place ? ' in ' + place : '' });
  }

  const pain = fill(pick(seg.pains, id, 'pain'), vars);
  const offer = fill(pick(seg.offers, id, 'offer'), vars);
  const greet = name ? pick(['hi ' + name + ',', 'hey ' + name + ','], id, 'greet') : pick(['hi,', 'hey,'], id, 'greet');
  const shortGreet = name ? 'hi ' + name + ',' : 'hi,';

  // Positioning, right before the offer: sets this apart from the generic "AI agent / chatbot" pitches
  // owners already ignore, so the offer that follows reads as practical work.
  const notChatbot = pick([
    'i\'m not here to sell you the average AI agent or chatbot that adds nothing to your business.',
    'i don\'t sell generic AI agents or chatbots that look clever and do nothing for your business.',
    'this isn\'t another AI chatbot pitch. most of those add no real value to a business.'
  ], id, 'notChatbot');

  // Pilot offer: they see it working on their own process before committing.
  const pilot = fill(pick([
    'i can build a small pilot on your real workflow first, so you see the time and cost it saves.',
    'happy to build a working pilot first, so you can see the hours and money it saves yourself.',
    'i can put together a pilot demo for {brand}, so you see the time and cost savings before committing.'
  ], id, 'pilot'), vars);
  const ask = pick([
    'worth a 10 minute call?',
    'open to a quick 10 minute call this week?',
    'want me to walk you through it? takes 10 minutes.'
  ], id, 'ask');

  const e1 = [greet, opener, pain, notChatbot, offer, pilot, ask, SIGNATURE].join('\n\n');
  let subject = fill(pick(seg.subjects, id, 'subject'), vars);
  if (subject.length > 45) {
    // Long company names make clumsy subjects; use the segment's brand-free subject instead.
    subject = seg.subjects.filter(s => s.indexOf('{brand}') === -1)[0] || 'quick question';
  }

  const bump = [shortGreet, fill(pick([
    'bumping this in case it got buried. worth a quick chat about {short}, or not a priority right now?',
    'following up on my note below. if this isn\'t a problem for {brand} right now, just say so and i\'ll leave it there.',
    'circling back on this one. would it help to sort out {short} at {brand}, or is the timing off?'
  ], id, 'bump'), { short: seg.short, brand: brand }), 'Alex'].join('\n\n');

  const breakup = [shortGreet, fill(pick([
    'i\'ll stop following up after this one.\n\nif you ever want help with {short}, reply here and we\'ll pick it up from there.\n\nall the best with {brand},',
    'last note from me, i don\'t want to clutter your inbox.\n\nif you want to sort out {short} later, this thread will still be here. just reply.\n\ngood luck with {brand},'
  ], id, 'breakup'), { short: seg.short, brand: brand }), 'Alex'].join('\n\n').replace(',\n\nAlex', ',\nAlex');

  const more = [
    shortGreet,
    'thanks for getting back to me.',
    'here\'s how it usually works:',
    fill('1. a 15 minute call where you walk me through how {brand} handles {short} today.\n2. i build a pilot on your real workflow, using tools you already use (mainly Google Sheets, WhatsApp and email), so you can see it working and the time and cost it saves.\n3. if it\'s worth it, we agree one fixed price for the full setup before i start. you own all of it, and most setups are live within 1 to 2 weeks.', { brand: brand, short: seg.short }),
    'some of my past work: example.com/work',
    'what time works for a call this week? or send me your number and i\'ll call you.',
    'Alex Morgan\n+91 55500 12345'
  ].join('\n\n');

  const no = [
    shortGreet,
    'no problem, thanks for letting me know.',
    fill('i won\'t follow up again. if anything changes later, you can reach me here.\n\nall the best with {brand},', { brand: brand }),
    'Alex'
  ].join('\n\n').replace(',\n\nAlex', ',\nAlex');

  const dmHook = segKey === 'store' && domain
    ? 'came across ' + domain + '.'
    : segKey === 'indiamart' ? 'came across ' + brand + ' on IndiaMart.'
    : reviews > 5 && rating > 0 ? 'saw ' + brand + ' on Google (' + rating + '★, ' + reviews + ' reviews).' : 'came across ' + brand + '.';
  const dm = (name ? 'hey ' + name + ', ' : 'hey, ') + dmHook + ' quick one: ' + fill(seg.dmQ, vars) + '? ' + seg.dmOffer +
    '. worth a quick chat?\n\nAlex, example.com';

  return { segment: segKey, brand: brand, opener: opener, subject: subject, e1: e1, bump: bump, breakup: breakup, more: more, no: no, dm: dm };
}

// ---------- lint ----------

const BANNED = [
  /[—–]/, /\bleverag/i, /\bstreamlin/i, /\bseamless/i, /game[- ]?changer/i, /\bunlock/i, /business os/i,
  /i hope this (email )?finds you/i, /\bdamn\b/i, /\bbleed/i, /10-15 h(ou)?rs/i, /\bsynerg/i, /\brevolutioni[sz]/i,
  /cutting[- ]edge/i, /\bdelve\b/i, /\belevate\b/i, /\bempower/i, /\{\w+\}/, /undefined|null|NaN/
];

/** Returns a list of problems with a lead's copy (empty = clean). */
function lintCopy(copy) {
  const problems = [];
  // The lead's own brand can legitimately contain words like "Empower"; only our wording is checked.
  const ours = text => (copy.brand ? String(text).split(copy.brand).join('') : String(text));
  ['subject', 'e1', 'bump', 'breakup', 'more', 'no', 'dm'].forEach(k => {
    BANNED.forEach(re => { if (re.test(ours(copy[k]))) problems.push(k + ' matches ' + re); });
  });
  const words = s => s.split(/\s+/).filter(Boolean).length;
  if (words(copy.e1) > 135) problems.push('e1 too long: ' + words(copy.e1) + ' words');
  if (words(copy.bump) > 45) problems.push('bump too long: ' + words(copy.bump) + ' words');
  if (words(copy.dm) > 60) problems.push('dm too long: ' + words(copy.dm) + ' words');
  if (copy.subject.length > 60) problems.push('subject too long: ' + copy.subject);
  return problems;
}

module.exports = { writeCopy, lintCopy, SEGMENTS, brandName, storeProduct, cleanPlace, domainOf };
