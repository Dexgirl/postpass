import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, Button, DynamicTable, Heading, Inline, Label, Link, Lozenge, SectionMessage, Spinner,
  Stack, Strong, Text, Textfield, Toggle, xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const tile = (bg) => xcss({
  padding: 'space.200',
  borderRadius: 'border.radius.200',
  backgroundColor: bg,
  minWidth: '160px',
});
const card = xcss({
  padding: 'space.200',
  borderRadius: 'border.radius.200',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderColor: 'color.border',
});

const LABELS = {
  instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', facebook: 'Facebook', linkedin: 'LinkedIn',
  x: 'X', website: 'Website', email: 'Email', tv: 'TV', radio: 'Radio', out_of_home: 'Out of home', in_store: 'In store',
};
const fmtDate = (d) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : 'Never');

function DaysLozenge({ l }) {
  if (l.licenceStatus === 'pending') return <Lozenge appearance="moved">Waiting for a person</Lozenge>;
  if (l.daysLeft === null) return <Lozenge appearance="success">Never expires</Lozenge>;
  if (l.daysLeft < 0) return <Lozenge appearance="removed" isBold>Expired {-l.daysLeft} days ago</Lozenge>;
  if (l.daysLeft === 0) return <Lozenge appearance="removed" isBold>Ends today</Lozenge>;
  if (l.daysLeft <= 30) return <Lozenge appearance="moved" isBold>{l.daysLeft} days left</Lozenge>;
  return <Lozenge appearance="success">{l.daysLeft} days left</Lozenge>;
}

function Tile({ label, count, bg, hint }) {
  return (
    <Box xcss={tile(bg)}>
      <Stack space="space.050">
        <Text size="small">{label}</Text>
        <Heading size="large">{String(count)}</Heading>
        <Text size="small">{hint}</Text>
      </Stack>
    </Box>
  );
}

function App() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [projectKey, setProjectKey] = useState('');
  const [prefill, setPrefill] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [seeded, setSeeded] = useState(null);

  const load = async () => {
    setError(null);
    try { setData(await invoke('listLicences')); } catch (e) { setError(e.message || String(e)); }
  };
  useEffect(() => { load(); }, []);

  const seed = async () => {
    setSeeding(true);
    setError(null);
    try {
      const r = await invoke('seedDemo', { projectKey, prefill });
      setSeeded(r.created);
      await load();
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setSeeding(false);
    }
  };

  if (!data && !error) return <Spinner label="Loading licences" />;

  const licences = data?.licences || [];
  const order = { expired: 0, ending: 1, pending: 2, active: 3 };
  const sorted = [...licences].sort((a, b) => (order[a.licenceStatus] - order[b.licenceStatus])
    || ((a.daysLeft ?? 99999) - (b.daysLeft ?? 99999)));
  const count = (s) => licences.filter((l) => l.licenceStatus === s).length;

  const head = {
    cells: [
      { key: 'left', content: 'Time left' },
      { key: 'asset', content: 'Asset' },
      { key: 'ticket', content: 'Ticket' },
      { key: 'ends', content: 'Ends' },
      { key: 'where', content: 'Where it may run' },
      { key: 'paid', content: 'Paid ads' },
    ],
  };
  const rows = sorted.map((l) => {
    const r = l.rights || {};
    const where = `${(r.channels || []).map((c) => LABELS[c] || c).join(', ') || 'None'} · ${
      (r.countries || []).join(', ')}${r.excluded_countries?.length ? ` except ${r.excluded_countries.join(', ')}` : ''}`;
    return {
      key: l.key,
      cells: [
        { key: 'left', content: <DaysLozenge l={l} /> },
        { key: 'asset', content: <Text>{r.asset || l.summary}</Text> },
        { key: 'ticket', content: <Link href={`/browse/${l.key}`}>{l.key}</Link> },
        { key: 'ends', content: <Text>{fmtDate(r.end_date)}</Text> },
        { key: 'where', content: <Text size="small">{r.commercial_use === false ? 'Editorial only: no marketing' : where}</Text> },
        { key: 'paid', content: <Text size="small">{(r.paid_channels || []).length ? (r.paid_channels || []).map((c) => LABELS[c] || c).join(', ') : 'No'}</Text> },
      ],
    };
  });

  return (
    <Stack space="space.300">
      <Stack space="space.050">
        <Heading size="large">Licence countdown</Heading>
        <Text>Every licence PostPass knows about, soonest problem first. Expired content must come down; ending licences need renewing.</Text>
      </Stack>

      {error && <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>}

      <Inline space="space.200" shouldWrap>
        <Tile label="Expired" count={count('expired')} bg="color.background.danger" hint="Take posts down" />
        <Tile label="Ending within 30 days" count={count('ending')} bg="color.background.warning" hint="Renew or plan removal" />
        <Tile label="Waiting for a person" count={count('pending')} bg="color.background.discovery" hint="Confirm the extracted rights" />
        <Tile label="Active" count={count('active')} bg="color.background.success" hint="Cleared within their terms" />
      </Inline>

      <Inline spread="space-between" alignBlock="center">
        <Text size="small">Today is {fmtDate(data?.today)}. Dates count as inside the licence on the first and last day.</Text>
        <Button appearance="subtle" onClick={load}>Refresh</Button>
      </Inline>

      <DynamicTable
        head={head}
        rows={rows}
        emptyView="No licences yet. Read a contract on a ticket with the PostPass agent, or load the demo tickets below."
      />

      <Box xcss={card}>
        <Stack space="space.150">
          <Heading size="xsmall">Load demo tickets</Heading>
          <Text>Creates 10 tickets with fictional sample contracts (music, influencer and stock), including one with a hidden instruction aimed at AI.</Text>
          <Inline space="space.200" alignBlock="end" shouldWrap>
            <Stack space="space.050">
              <Label labelFor="space">Space key</Label>
              <Textfield id="space" value={projectKey} placeholder="MC" onChange={(e) => setProjectKey(e.target.value)} />
            </Stack>
            <Inline space="space.100" alignBlock="center">
              <Toggle id="prefill" isChecked={prefill} onChange={(e) => setPrefill(e.target.checked)} />
              <Label labelFor="prefill">Pre-fill rights (still need a person to confirm)</Label>
            </Inline>
            <Button appearance="primary" isDisabled={seeding || !projectKey} onClick={seed}>
              {seeding ? 'Creating…' : 'Create 10 demo tickets'}
            </Button>
          </Inline>
          {seeded && (
            <SectionMessage appearance="success">
              <Text>Created <Strong>{seeded.join(', ')}</Strong>.</Text>
            </SectionMessage>
          )}
        </Stack>
      </Box>
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
