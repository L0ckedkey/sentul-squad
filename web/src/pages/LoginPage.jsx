import { useEffect, useState } from 'react';
import {
  Box, Button, Container, Group, Loader, Paper, PinInput, SimpleGrid, Stack, Tabs, Text, TextInput,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { IconCheck, IconAlertTriangle } from '@tabler/icons-react';
import { api } from '../lib/api.js';
import { useAuth } from '../auth.jsx';
import { daysUntil, int } from '../lib/format.js';

function Ridges() {
  return (
    <svg className="hero-ridges" viewBox="0 0 1440 500" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path d="M0 260 L180 150 L320 230 L520 90 L700 210 L880 120 L1060 230 L1240 140 L1440 220 V500 H0Z" fill="#1f4d2c" />
      <path d="M0 330 L160 250 L360 320 L560 210 L760 310 L980 220 L1180 320 L1440 250 V500 H0Z" fill="#2c6b3b" />
      <path d="M0 400 L220 330 L460 400 L700 320 L960 410 L1200 340 L1440 400 V500 H0Z" fill="#3c8a4a" />
      <path d="M520 90 L470 120 L500 132 L522 118 L548 136 L572 128Z" fill="#fff" opacity=".85" />
      <path d="M0 470 C 240 440, 420 480, 700 455 S 1180 430, 1440 465 V500 H0Z" fill="#9be15d" opacity=".9" />
      <path d="M40 470 C 260 445, 430 480, 700 458 S 1150 436, 1400 462" fill="none" stroke="#14361f" strokeWidth="3" strokeDasharray="2 12" strokeLinecap="round" />
    </svg>
  );
}

export default function LoginPage() {
  const { signIn, config } = useAuth();
  const [tab, setTab] = useState('login');
  const [username, setUsername] = useState('');
  const [display, setDisplay] = useState('');
  const [pin, setPin] = useState('');
  const [needsPin, setNeedsPin] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [debounced] = useDebouncedValue(username.trim(), 350);
  const [avail, setAvail] = useState(null); // null | 'checking' | {available, reason}

  useEffect(() => {
    if (tab !== 'register' || !debounced) { setAvail(null); return; }
    let live = true;
    setAvail('checking');
    api(`/username-available?u=${encodeURIComponent(debounced)}`).then((r) => live && setAvail(r)).catch(() => live && setAvail(null));
    return () => { live = false; };
  }, [debounced, tab]);

  useEffect(() => { setError(''); setPin(''); setNeedsPin(false); }, [tab]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const r = tab === 'register'
        ? await api('/register', { method: 'POST', body: { username: username.trim(), display_name: display, pin: pin || undefined } })
        : await api('/login', { method: 'POST', body: { username: username.trim(), pin: pin || undefined } });
      signIn(r.token, r.user);
    } catch (err) {
      if (err.data?.needs_pin) setNeedsPin(true);
      setError(err.message);
    } finally { setBusy(false); }
  }

  const r = config?.race;
  const days = r ? daysUntil(config.today, r.date) : null;
  const availOk = avail && avail !== 'checking' && avail.available;

  return (
    <Box className="hero">
      <Ridges />
      <Container size="lg" py={{ base: 32, md: 72 }} pos="relative">
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing={48}>
          <Stack gap="md" justify="center">
            <Group gap={10}>
              <svg width="40" height="40" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#9be15d" /><path d="M6 50 24 22l9 13 7-9 18 24z" fill="#14361f" /></svg>
              <Text className="num" fw={800} fz={26}>SENTUL SQUAD</Text>
            </Group>
            <div className="hero-title">Latihan bareng,<br />finish bareng.</div>
            <Text fz="lg" c="rgba(255,255,255,.8)" maw={460}>
              Kalender latihan bersama buat {r ? r.name : 'race'} — catat hiking, lari, dan strength, kumpulin poin, kejar lencana, saling semangatin.
            </Text>
            {r && (
              <Group gap="xl" mt="xs">
                <div><Text className="num" fw={800} fz={40} lh={1} c="#9be15d">{days > 0 ? days : 0}</Text><Text size="sm" c="rgba(255,255,255,.7)">hari lagi</Text></div>
                <div><Text className="num" fw={800} fz={40} lh={1}>{r.distanceKm}K</Text><Text size="sm" c="rgba(255,255,255,.7)">jarak</Text></div>
                <div><Text className="num" fw={800} fz={40} lh={1}>+{int(r.gainM)}</Text><Text size="sm" c="rgba(255,255,255,.7)">meter naik</Text></div>
                <div><Text className="num" fw={800} fz={40} lh={1}>{r.cotHours}j</Text><Text size="sm" c="rgba(255,255,255,.7)">cut-off</Text></div>
              </Group>
            )}
          </Stack>

          <Paper className="login-card" p="xl" radius="xl" shadow="xl" withBorder={false} maw={440} w="100%" mx="auto">
            <Tabs value={tab} onChange={setTab} variant="pills" radius="xl">
              <Tabs.List grow mb="lg">
                <Tabs.Tab value="login">Masuk</Tabs.Tab>
                <Tabs.Tab value="register">Daftar</Tabs.Tab>
              </Tabs.List>
            </Tabs>
            <form onSubmit={submit}>
              <Stack>
                <TextInput
                  label="Username" placeholder="hans" required autoComplete="username" autoFocus
                  value={username} onChange={(e) => { setUsername(e.currentTarget.value); setNeedsPin(false); }}
                  rightSection={tab === 'register' && (avail === 'checking' ? <Loader size={14} /> : avail ? (avail.available ? <IconCheck size={16} color="green" /> : <IconAlertTriangle size={16} color="red" />) : null)}
                  error={tab === 'register' && avail && avail !== 'checking' && !avail.available ? avail.reason : null}
                  description={tab === 'register' ? '3–20 karakter, nggak boleh sama dengan yang lain' : 'Cukup username, tanpa password'}
                />
                {tab === 'register' && <TextInput label="Nama tampilan" placeholder="Hans" value={display} onChange={(e) => setDisplay(e.currentTarget.value)} maxLength={40} />}
                {(tab === 'register' || needsPin) && (
                  <div>
                    <Text size="sm" fw={500}>{tab === 'register' ? 'PIN (opsional)' : 'PIN'}</Text>
                    <Text size="xs" c="dimmed" mb={6}>{tab === 'register' ? 'Biar teman nggak iseng masuk pakai nama lo. Kosongin kalau nggak perlu.' : 'Akun ini dikunci PIN'}</Text>
                    <PinInput length={4} type="number" mask value={pin} onChange={setPin} aria-label="PIN" />
                  </div>
                )}
                {error && <Text c="red" size="sm">{error}</Text>}
                <Button type="submit" size="md" loading={busy} disabled={tab === 'register' && !availOk}>
                  {tab === 'register' ? 'Gabung squad' : 'Masuk'}
                </Button>
              </Stack>
            </form>
          </Paper>
        </SimpleGrid>
      </Container>
    </Box>
  );
}
