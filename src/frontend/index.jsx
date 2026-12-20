import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, Button, ButtonGroup, DatePicker, Heading, Inline, Label, Lozenge, SectionMessage,
  Select, Spinner, Stack, Strong, Text, Textfield, Toggle, User, xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const card = xcss({
  padding: 'space.200',
  borderRadius: 'border.radius.200',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderColor: 'color.border',
});
const passBanner = xcss({ padding: 'space.200', borderRadius: 'border.radius.200', backgroundColor: 'color.background.success' });
const blockBanner = xcss({ padding: 'space.200', borderRadius: 'border.radius.200', backgroundColor: 'color.background.danger' });
const quoteBox = xcss({
  paddingInline: 'space.150',
  paddingBlock: 'space.075',
  borderLeftWidth: 'border.width.outline',
  borderLeftStyle: 'solid',
  borderLeftColor: 'color.border.discovery',
  backgroundColor: 'color.background.neutral.subtle.hovered',
});

const LABELS = {
  instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', facebook: 'Facebook', linkedin: 'LinkedIn',
  x: 'X', website: 'Website', email: 'Email', tv: 'TV', radio: 'Radio', out_of_home: 'Billboards / out of home', in_store: 'In store',
};
const pretty = (xs) => (xs && xs.length ? xs.map((x) => LABELS[x] || x).join(', ') : 'None');
const fmtDate = (d) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');

function Proof({ quote, found }) {
  if (!quote) return <Text size="small"><Lozenge appearance="default">No quote</Lozenge></Text>;
  return (
    <Stack space="space.050">
      <Box xcss={quoteBox}><Text size="small"><Strong>“{quote}”</Strong></Text></Box>
      <Inline>
        {found
          ? <Lozenge appearance="success">Found word for word in the contract</Lozenge>
          : <Lozenge appearance="removed">Not found in the contract: check it</Lozenge>}
      </Inline>
    </Stack>
  );
}

function Field({ label, value, quote, found }) {
  return (
    <Stack space="space.075">
      <Inline space="space.100" alignBlock="center">
        <Text weight="bold">{label}</Text>
        <Text>{value}</Text>
      </Inline>
      {quote !== undefined && <Proof quote={quote} found={found} />}
    </Stack>
  );
}

function Verdict({ decision, rights }) {
  const pass = decision.verdict === 'ALLOW';
  return (
    <Box xcss={pass ? passBanner : blockBanner}>
      <Stack space="space.050">
        <Inline space="space.100" alignBlock="center">
          <Lozenge appearance={pass ? 'success' : 'removed'} isBold>{pass ? 'PASS' : 'NO PASS'}</Lozenge>
          <Heading size="small">{pass ? 'Cleared to post' : 'Not cleared to post'}</Heading>
        </Inline>
        <Text>{decision.message}</Text>
        {!pass && decision.reason && <Text size="small">Rule: {decision.reason}</Text>}
        {!rights?.confirmed && rights && <Text size="small">The rights below are waiting for a person to confirm them.</Text>}
      </Stack>
    </Box>
  );
}

function RightsEditor({ rights, onSave, onCancel, busy }) {
  const r = rights || {};
  const q = r.quotes || {};
  const [f, setF] = useState({
    asset: r.asset || '',
    licence_type: r.licence_type || '',
    commercial_use: r.commercial_use !== false,
    channels: (r.channels || []).join(', '),
    paid_channels: (r.paid_channels || []).join(', '),
    countries: (r.countries || []).join(', '),
    excluded_countries: (r.excluded_countries || []).join(', '),
    start_date: r.start_date || '',
    end_date: r.end_date || '',
    quote_channels: q.channels || '',
    quote_countries: q.countries || '',
    quote_dates: q.dates || '',
    quote_paid: q.paid || '',
    quote_commercial: q.commercial || '',
    notes: r.notes || '',
  });
  const text = (key, label, hint) => (
    <Stack space="space.050">
      <Label labelFor={key}>{label}</Label>
      <Textfield id={key} value={f[key]} placeholder={hint} onChange={(e) => setF({ ...f, [key]: e.target.value })} />
    </Stack>
  );
  return (
    <Stack space="space.150">
      {text('asset', 'Asset', 'Song, video, photo or creator content')}
      <Inline space="space.100" alignBlock="center">
        <Toggle id="commercial" isChecked={f.commercial_use} onChange={(e) => setF({ ...f, commercial_use: e.target.checked })} />
        <Label labelFor="commercial">Commercial (marketing) use allowed</Label>
      </Inline>
      {text('channels', 'Channels', 'instagram, tiktok')}
      {text('paid_channels', 'Channels where paid ads are allowed', 'leave empty if none')}
      {text('countries', 'Countries (2-letter codes or WORLDWIDE)', 'GB, IE')}
      {text('excluded_countries', 'Excluded countries', 'US, CA')}
      <Inline space="space.200">
        <Stack space="space.050">
          <Label labelFor="start">Starts</Label>
          <DatePicker id="start" placeholder="Pick a date" value={f.start_date} onChange={(v) => setF({ ...f, start_date: v })} />
        </Stack>
        <Stack space="space.050">
          <Label labelFor="end">Ends (empty = never)</Label>
          <DatePicker id="end" placeholder="No end date" value={f.end_date} onChange={(v) => setF({ ...f, end_date: v })} />
        </Stack>
      </Inline>
      {text('quote_channels', 'Proof for channels (exact contract words)')}
      {text('quote_countries', 'Proof for countries')}
      {text('quote_dates', 'Proof for dates')}
      {text('quote_paid', 'Proof for paid use')}
      {text('notes', 'Notes for the reviewer')}
      <ButtonGroup>
        <Button appearance="primary" isDisabled={busy} onClick={() => onSave(f)}>Save rights</Button>
        <Button appearance="subtle" onClick={onCancel}>Cancel</Button>
      </ButtonGroup>
    </Stack>
  );
}

function PlanForm({ plan, channels, onSave, busy }) {
  const p = plan || {};
  const [channel, setChannel] = useState(p.channel || '');
  const [country, setCountry] = useState(p.country || '');
  const [date, setDate] = useState(p.date || '');
  const [paid, setPaid] = useState(Boolean(p.paid));
  const options = channels.map((c) => ({ label: LABELS[c] || c, value: c }));
  return (
    <Stack space="space.150">
      <Stack space="space.050">
        <Label labelFor="channel">Channel</Label>
        <Select id="channel" options={options} value={options.find((o) => o.value === channel)} onChange={(o) => setChannel(o?.value || '')} />
      </Stack>
      <Inline space="space.200">
        <Stack space="space.050">
          <Label labelFor="country">Country (2-letter code)</Label>
          <Textfield id="country" value={country} placeholder="GB" onChange={(e) => setCountry(e.target.value)} />
        </Stack>
        <Stack space="space.050">
          <Label labelFor="date">Post date</Label>
          <DatePicker id="date" value={date} placeholder="Pick a date" onChange={(v) => setDate(v)} />
        </Stack>
      </Inline>
      <Inline space="space.100" alignBlock="center">
        <Toggle id="paid" isChecked={paid} onChange={(e) => setPaid(e.target.checked)} />
        <Label labelFor="paid">Paid or boosted post</Label>
      </Inline>
      <Inline>
        <Button appearance="primary" isDisabled={busy} onClick={() => onSave({ channel, country, date, paid })}>Save plan and check</Button>
      </Inline>
    </Stack>
  );
}

const FIELD_NAMES = { channels: 'Channels', countries: 'Countries', dates: 'Dates', paid: 'Paid use', commercial: 'Commercial use' };

function Receipt({ receipt, last, busy, onPost }) {
  const pass = receipt.verdict === 'ALLOW';
  const p = receipt.plan || {};
  return (
    <Box xcss={card}>
      <Stack space="space.150">
        <Inline spread="space-between" alignBlock="center">
          <Heading size="xsmall">3. Decision receipt</Heading>
          <Lozenge appearance={pass ? 'success' : 'removed'}>{pass ? 'PASS' : 'NO PASS'}</Lozenge>
        </Inline>
        <Text>
          <Strong>{p.paid ? 'Paid' : 'Organic'} {LABELS[p.channel] || p.channel || '?'} post in {p.country || '?'} on {fmtDate(p.date) || '?'}</Strong>
        </Text>
        <Text size="small">Rule: {receipt.rule}. {receipt.message}</Text>
        {receipt.evidence.map((e) => (
          <Stack space="space.050" key={e.field}>
            <Text size="small" weight="bold">{FIELD_NAMES[e.field] || e.field}, from the contract:</Text>
            <Box xcss={quoteBox}><Text size="small">“{e.quote}”</Text></Box>
          </Stack>
        ))}
        {receipt.rights_confirmed_by
          ? <Inline space="space.100" alignBlock="center"><Text size="small">Rights confirmed by</Text><User accountId={receipt.rights_confirmed_by} /><Text size="small">on {new Date(receipt.rights_confirmed_at).toLocaleString('en-GB')}</Text></Inline>
          : <Text size="small">Rights not confirmed by a person yet.</Text>}
        <Text size="small">Decided by plain-code rules, not by AI.</Text>
        {last && (
          <Text size="small">
            Last publish attempt: {last.verdict === 'ALLOW' ? 'allowed' : `blocked (${last.rule})`} on {new Date(last.checked_at).toLocaleString('en-GB')}.
          </Text>
        )}
        <Inline><Button isDisabled={busy} onClick={onPost}>Add receipt to the ticket as a comment</Button></Inline>
      </Stack>
    </Box>
  );
}

function App() {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState(null);

  const run = async (name, payload) => {
    setBusy(true);
    setError(null);
    try {
      setState(await invoke(name, payload));
      setEditing(false);
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => { run('getState'); }, []);

  if (!state) return error ? <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage> : <Spinner label="Loading PostPass" />;

  const { rights, plan, decision, quoteChecks, injections, daysLeft, log, receipt, lastPublishCheck } = state;
  const q = rights?.quotes || {};

  return (
    <Stack space="space.200">
      <Text size="small">No pass, no post. The AI only reads the contract. Plain rules decide, after a person confirms.</Text>

      <Verdict decision={decision} rights={rights} />

      {error && <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>}

      {injections.length > 0 && (
        <SectionMessage appearance="warning" title="Hidden instruction found in this contract">
          <Text>This contract contains text aimed at AI tools. PostPass ignores it and only uses rights a person confirms:</Text>
          <Text><Strong>“{injections[0]}”</Strong></Text>
        </SectionMessage>
      )}

      <Box xcss={card}>
        <Stack space="space.200">
          <Inline spread="space-between" alignBlock="center">
            <Heading size="xsmall">1. Licence rights</Heading>
            {!rights && <Lozenge>Not read yet</Lozenge>}
            {rights && !rights.confirmed && <Lozenge appearance="moved">Waiting for a person</Lozenge>}
            {rights?.confirmed && <Lozenge appearance="success">Confirmed</Lozenge>}
          </Inline>

          {editing ? (
            <RightsEditor rights={rights} busy={busy} onCancel={() => setEditing(false)} onSave={(f) => run('saveRights', { rights: f })} />
          ) : !rights ? (
            <Stack space="space.100">
              <Text>Paste the contract into the ticket description, then ask the PostPass Rights Reader agent in Rovo chat to read it. Or type the rights in yourself.</Text>
              <Inline><Button onClick={() => setEditing(true)}>Enter rights by hand</Button></Inline>
            </Stack>
          ) : (
            <Stack space="space.200">
              {rights.asset && <Field label="Asset" value={rights.asset} />}
              <Field label="Commercial use" value={rights.commercial_use ? 'Allowed' : 'Not allowed (editorial only)'}
                quote={q.commercial || undefined} found={quoteChecks.commercial} />
              <Field label="Channels" value={pretty(rights.channels)} quote={q.channels} found={quoteChecks.channels} />
              <Field label="Paid ads on" value={pretty(rights.paid_channels)} quote={q.paid} found={quoteChecks.paid} />
              <Field label="Countries"
                value={`${(rights.countries || []).join(', ') || 'None'}${rights.excluded_countries?.length ? ` except ${rights.excluded_countries.join(', ')}` : ''}`}
                quote={q.countries} found={quoteChecks.countries} />
              <Field label="Dates"
                value={`${fmtDate(rights.start_date) || '?'} to ${rights.end_date ? fmtDate(rights.end_date) : 'never expires'}`}
                quote={q.dates} found={quoteChecks.dates} />
              {daysLeft !== null && (
                <Inline>
                  {daysLeft < 0
                    ? <Lozenge appearance="removed">Expired {-daysLeft} days ago</Lozenge>
                    : <Lozenge appearance={daysLeft <= 30 ? 'moved' : 'inprogress'}>Licence ends in {daysLeft} days</Lozenge>}
                </Inline>
              )}
              {rights.notes && <SectionMessage appearance="information"><Text>{rights.notes}</Text></SectionMessage>}
              <Text size="small">
                Read by {rights.source === 'rovo-agent' ? 'the PostPass agent' : rights.source === 'demo-seed' ? 'demo data' : 'a person'}.
                {rights.confirmed && rights.confirmed_by ? ' Confirmed by ' : ''}
              </Text>
              {rights.confirmed && rights.confirmed_by && <User accountId={rights.confirmed_by} />}
              <ButtonGroup>
                {!rights.confirmed && <Button appearance="primary" isDisabled={busy} onClick={() => run('confirmRights')}>I checked these against the contract: confirm</Button>}
                {rights.confirmed && <Button appearance="subtle" isDisabled={busy} onClick={() => run('unconfirmRights')}>Remove confirmation</Button>}
                <Button appearance="subtle" isDisabled={busy} onClick={() => setEditing(true)}>Edit</Button>
              </ButtonGroup>
            </Stack>
          )}
        </Stack>
      </Box>

      <Box xcss={card}>
        <Stack space="space.200">
          <Heading size="xsmall">2. The post you want to run</Heading>
          <PlanForm plan={plan} channels={state.channels} busy={busy} onSave={(p) => run('savePlan', { plan: p })} />
        </Stack>
      </Box>

      {plan && <Receipt receipt={receipt} last={lastPublishCheck} busy={busy} onPost={() => run('postReceipt')} />}

      {log.length > 0 && (
        <Stack space="space.050">
          <Heading size="xxsmall">Audit trail</Heading>
          {log.slice(0, 6).map((l, i) => (
            <Text key={i} size="small">{new Date(l.at).toLocaleString('en-GB')} · {l.event}</Text>
          ))}
        </Stack>
      )}
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
