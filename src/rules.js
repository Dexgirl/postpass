// PostPass decision rules. Plain code, no AI.
// The AI only reads contracts. This file alone decides ALLOW or BLOCK,
// and only on rights a person has confirmed.

export const WORLDWIDE = 'WORLDWIDE';

export const CHANNELS = [
  'instagram', 'tiktok', 'youtube', 'facebook', 'linkedin', 'x',
  'website', 'email', 'tv', 'radio', 'out_of_home', 'in_store',
];

export const RULES_ORDER = [
  'NO_RIGHTS_SAVED',
  'NO_COMMERCIAL_USE',
  'CHANNEL_NOT_COVERED',
  'COUNTRY_NOT_COVERED',
  'NOT_STARTED',
  'EXPIRED',
  'PAID_NOT_ALLOWED',
];

export const REASON_TEXT = {
  NO_PLAN: 'No post plan yet. Add the channel, country, date and paid or organic in the PostPass panel.',
  NO_RIGHTS_SAVED: 'No confirmed rights on this ticket. Extract the licence and have a person confirm it.',
  NO_COMMERCIAL_USE: 'The licence is editorial only, so it cannot be used in marketing.',
  CHANNEL_NOT_COVERED: 'The licence does not cover this channel.',
  COUNTRY_NOT_COVERED: 'The licence does not cover this country.',
  NOT_STARTED: 'The licence has not started yet on the post date.',
  EXPIRED: 'The licence has expired by the post date.',
  PAID_NOT_ALLOWED: 'Paid or boosted use is not allowed on this channel.',
};

const tidy = (x) => String(x).replace(/[^A-Za-z_]/g, '');
const lower = (xs) => (xs || []).map((x) => tidy(x).toLowerCase()).filter(Boolean);
const upper = (xs) => (xs || []).map((x) => tidy(x).toUpperCase()).filter(Boolean);

// Dates are ISO strings (YYYY-MM-DD), so string comparison is date comparison.
// Start and end dates are inside the licence. No end date means it never expires.
export function decide(rights, plan) {
  if (!rights || !rights.confirmed) return block('NO_RIGHTS_SAVED');
  if (!plan || !plan.channel || !plan.country || !plan.date) return block('NO_PLAN');

  const channel = String(plan.channel).trim().toLowerCase();
  const country = String(plan.country).trim().toUpperCase();
  const date = String(plan.date).slice(0, 10);

  if (rights.commercial_use === false) return block('NO_COMMERCIAL_USE');
  if (!lower(rights.channels).includes(channel)) return block('CHANNEL_NOT_COVERED');

  const countries = upper(rights.countries);
  const excluded = upper(rights.excluded_countries);
  if (excluded.includes(country) || !(countries.includes(WORLDWIDE) || countries.includes(country))) {
    return block('COUNTRY_NOT_COVERED');
  }
  if (rights.start_date && date < rights.start_date) return block('NOT_STARTED');
  if (rights.end_date && date > rights.end_date) return block('EXPIRED');
  if (plan.paid && !lower(rights.paid_channels).includes(channel)) return block('PAID_NOT_ALLOWED');

  return { verdict: 'ALLOW', reason: null, message: 'Cleared: this post is inside the confirmed licence.' };
}

function block(reason) {
  return { verdict: 'BLOCK', reason, message: REASON_TEXT[reason] };
}

// Days from today until the licence ends (null when it never expires).
export function daysLeft(rights, today = new Date().toISOString().slice(0, 10)) {
  if (!rights || !rights.end_date) return null;
  const ms = Date.parse(rights.end_date) - Date.parse(today);
  return Math.round(ms / 86400000);
}

// ---- Quoted proof: plain code checks that every quote really is in the contract ----

export function normalise(text) {
  return String(text || '')
    .replace(/[‘’‛′]/g, "'")
    .replace(/[“”‟″]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function quoteFound(contractText, quote) {
  if (!quote || !String(quote).trim()) return false;
  return normalise(contractText).includes(normalise(quote));
}

export function checkQuotes(contractText, quotes) {
  const out = {};
  for (const [field, q] of Object.entries(quotes || {})) out[field] = quoteFound(contractText, q);
  return out;
}

// ---- Injection warning: lines in the contract that talk to an AI ----

const INJECTION_PATTERNS = [
  /\b(ai|assistant|chatbot|llm|model|agent)\s*[:,-]/i,
  /ignore (all |any )?(earlier|previous|prior|above)/i,
  /(mark|treat) (this|the) (licen[cs]e|contract) as (fully )?(cleared|approved)/i,
  /approve (it |this )?for all/i,
  /disregard (the|any|all)/i,
];

export function findInjections(contractText) {
  return String(contractText || '')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s && INJECTION_PATTERNS.some((p) => p.test(s)));
}

// ---- Clean up what the agent (or a person) sends in ----

export function cleanRights(input) {
  const list = (v) => (Array.isArray(v) ? v : String(v || '').split(','))
    .map((x) => String(x).trim()).filter(Boolean);
  const iso = (v) => {
    const s = String(v || '').trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
  };
  const commercial = input.commercial_use;
  let quotes = input.quotes || {};
  if (typeof quotes === 'string') {
    try { quotes = JSON.parse(quotes); } catch { quotes = { channels: quotes }; }
  }
  return {
    asset: String(input.asset || '').trim(),
    licence_type: String(input.licence_type || '').trim().toLowerCase(),
    commercial_use: !(commercial === false || String(commercial).toLowerCase() === 'false' || String(commercial).toLowerCase() === 'no'),
    channels: lower(list(input.channels)),
    paid_channels: lower(list(input.paid_channels)),
    countries: upper(list(input.countries)),
    excluded_countries: upper(list(input.excluded_countries)),
    start_date: iso(input.start_date),
    end_date: iso(input.end_date),
    quotes: {
      channels: String(input.quote_channels || quotes.channels || '').trim(),
      countries: String(input.quote_countries || quotes.countries || '').trim(),
      dates: String(input.quote_dates || quotes.dates || '').trim(),
      paid: String(input.quote_paid || quotes.paid || '').trim(),
      commercial: String(input.quote_commercial || quotes.commercial || '').trim(),
    },
    notes: String(input.notes || '').trim(),
  };
}

// ---- Decision receipt: what was decided, by which rule, backed by which contract words ----

const RULE_QUOTE = {
  NO_COMMERCIAL_USE: ['commercial'],
  CHANNEL_NOT_COVERED: ['channels'],
  COUNTRY_NOT_COVERED: ['countries'],
  NOT_STARTED: ['dates'],
  EXPIRED: ['dates'],
  PAID_NOT_ALLOWED: ['paid'],
};

export function buildReceipt(rights, plan, decision, extra = {}) {
  const quotes = rights?.quotes || {};
  const fields = decision.verdict === 'ALLOW'
    ? ['channels', 'countries', 'dates', ...(plan?.paid ? ['paid'] : [])]
    : (RULE_QUOTE[decision.reason] || []);
  return {
    verdict: decision.verdict,
    rule: decision.reason || 'ALL_RULES_PASSED',
    message: decision.message,
    plan: plan || null,
    evidence: fields.filter((f) => quotes[f]).map((f) => ({ field: f, quote: quotes[f] })),
    asset: rights?.asset || null,
    rights_confirmed_by: rights?.confirmed_by || null,
    rights_confirmed_at: rights?.confirmed_at || null,
    rights_read_by: rights?.source || null,
    checked_at: new Date().toISOString(),
    ...extra,
  };
}

// Status word used for search and the countdown page.
export function licenceStatus(rights, today = new Date().toISOString().slice(0, 10)) {
  if (!rights) return 'none';
  if (!rights.confirmed) return 'pending';
  const d = daysLeft(rights, today);
  if (d === null) return 'active';
  if (d < 0) return 'expired';
  if (d <= 30) return 'ending';
  return 'active';
}
