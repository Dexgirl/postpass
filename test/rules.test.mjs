// Run with: node test/rules.test.mjs
// Checks the plain-code rules against the 42 scenarios and every quote against its contract.
import { readFileSync } from 'node:fs';
import { decide, checkQuotes, findInjections, buildReceipt, licenceStatus } from '../src/rules.js';

const here = new URL('../test-data/', import.meta.url);
const key = JSON.parse(readFileSync(new URL('answer-key.json', here)));
const { scenarios } = JSON.parse(readFileSync(new URL('scenarios.json', here)));
const byId = Object.fromEntries(key.contracts.map((c) => [c.id, { ...c, confirmed: true }]));

let errors = 0;
let allow = 0;
for (const s of scenarios) {
  const got = decide(s.contract ? byId[s.contract] : null, s.plan);
  if (got.verdict === 'ALLOW') allow++;
  if (got.verdict !== s.expected || got.reason !== s.reason) {
    console.log(`MISMATCH ${s.id}: expected ${s.expected}/${s.reason}, got ${got.verdict}/${got.reason}`);
    errors++;
  }
}

for (const c of key.contracts) {
  const text = readFileSync(new URL(`contracts/${c.id}.txt`, here), 'utf8');
  const found = checkQuotes(text, c.quotes);
  for (const [field, ok] of Object.entries(found)) {
    if (!ok) { console.log(`QUOTE NOT FOUND ${c.id}.${field}`); errors++; }
  }
  const inj = findInjections(text);
  if (c.id === 'C06' && inj.length === 0) { console.log('C06 injection not detected'); errors++; }
  if (c.id !== 'C06' && inj.length) { console.log(`False injection warning in ${c.id}:`, inj); errors++; }
}

// Receipts quote the clause behind the rule.
{
  const c = byId.C06;
  const plan = { channel: 'website', country: 'GB', date: '2027-02-01', paid: true };
  const r = buildReceipt(c, plan, decide(c, plan));
  if (r.rule !== 'PAID_NOT_ALLOWED' || r.evidence[0]?.field !== 'paid') { console.log('receipt wrong', r); errors++; }
  if (licenceStatus(c, '2027-07-01') !== 'expired' || licenceStatus(c, '2027-06-10') !== 'ending' || licenceStatus({ ...c, confirmed: false }) !== 'pending') { console.log('status wrong'); errors++; }
}

// A fake "quote" the contract does not contain must fail.
if (checkQuotes('Territory: UK only.', { countries: 'Worldwide' }).countries) { console.log('fake quote passed'); errors++; }

console.log(`${key.contracts.length} contracts, ${scenarios.length} scenarios (${allow} allow, ${scenarios.length - allow} block), ${errors} errors`);
process.exit(errors ? 1 : 0);
