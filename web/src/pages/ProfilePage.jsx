import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Badge, Button, ColorSwatch, Grid, Group, Paper, PinInput, Progress, SegmentedControl, SimpleGrid, Skeleton, Stack, Text, TextInput, Title, Tooltip, CheckIcon,
} from '@mantine/core';
import { BarChart } from '@mantine/charts';
import { notifications } from '@mantine/notifications';
import { IconFlame, IconHourglass } from '@tabler/icons-react';
import { api } from '../lib/api.js';
import { useAuth } from '../auth.jsx';
import { useActivityEditor } from '../App.jsx';
import { BADGE_ICONS, STATUS, dateShort, dur, km, int } from '../lib/format.js';
import { MountainCard, Stat, UserAvatar } from '../components/bits.jsx';
import ActivityCard from '../components/ActivityCard.jsx';

const COLORS = ['#e8590c', '#1c7ed6', '#2f9e44', '#c2255c', '#7048e8', '#f08c00', '#0c8599', '#e03131', '#5c940d', '#862e9c', '#1971c2', '#d6336c'];

function Prediction({ p, race }) {
  if (!p) {
    return (
      <Paper p="lg">
        <Group gap="xs"><IconHourglass size={20} /><Text fw={700}>Prediksi finish</Text></Group>
        <Text size="sm" c="dimmed" mt="xs">Belum ada patokan. Catat satu hiking/trail run minimal 6 km dengan elevasi ≥250 m, nanti prediksi {race.category} muncul di sini.</Text>
      </Paper>
    );
  }
  const st = STATUS[p.status];
  const pct = Math.min(100, (p.predicted_s / p.cot_s) * 100);
  const movPct = p.moving_predicted_s ? Math.min(100, (p.moving_predicted_s / p.cot_s) * 100) : null;
  return (
    <Paper p="lg">
      <Group justify="space-between">
        <Group gap="xs"><IconHourglass size={20} /><Text fw={700}>Prediksi finish {race.category}</Text></Group>
        <Badge color={st.color} variant="filled" c={p.status === 'mepet' ? 'dark' : undefined}>{st.label}</Badge>
      </Group>
      <Group align="baseline" gap="xs" mt="sm">
        <Text className="num" fw={800} fz={52} lh={1}>{dur(p.predicted_s)}</Text>
        <Text c="dimmed">dari COT {race.cotHours}:00:00</Text>
      </Group>
      <Progress.Root size={18} mt="md" radius="xl">
        <Progress.Section value={pct} color={st.color}><Progress.Label c={p.status === 'mepet' ? 'dark' : undefined}>dengan berhenti</Progress.Label></Progress.Section>
      </Progress.Root>
      {movPct && (
        <Progress.Root size={18} mt={6} radius="xl">
          <Progress.Section value={movPct} color="jungle"><Progress.Label>gerak saja {dur(p.moving_predicted_s, { short: true })}</Progress.Label></Progress.Section>
        </Progress.Root>
      )}
      <Text size="sm" mt="md">
        {p.buffer_s >= 0 ? <>Cadangan <b>{dur(p.buffer_s, { short: true })}</b> sebelum COT.</> : <>Lewat COT <b>{dur(-p.buffer_s, { short: true })}</b>.</>}
        {p.moving_ratio && p.moving_ratio < 0.8 && <> Waktu bergerak cuma {Math.round(p.moving_ratio * 100)}% — kurangi berhenti, itu cara tercepat buat motong waktu.</>}
      </Text>
      <Text size="xs" c="dimmed" mt={6}>
        Patokan: {p.title || 'aktivitas'} {dateShort(p.date)} — {km(p.distance_km)} km, +{int(p.elevation_m)} m, {dur(p.duration_s, { short: true })}. Diskalakan pakai jarak ekuivalen (100 m naik ≈ 1 km) dan rumus Riegel. Hujan dan lumpur bisa nambah waktu.
      </Text>
    </Paper>
  );
}

function Settings({ me, onSaved }) {
  const { setUser } = useAuth();
  const [name, setName] = useState(me.display_name);
  const [pin, setPin] = useState('');
  const save = async (body, msg) => {
    try { const u = await api('/me', { method: 'PATCH', body }); setUser(u); onSaved(); notifications.show({ color: 'jungle', message: msg }); }
    catch (e) { notifications.show({ color: 'red', message: e.message }); }
  };
  return (
    <Paper p="lg">
      <Text fw={700} mb="sm">Pengaturan akun</Text>
      <Stack>
        <div>
          <Text size="sm" fw={500} mb={6}>Warna di kalender</Text>
          <Group gap={8}>
            {COLORS.map((c) => (
              <ColorSwatch key={c} component="button" color={c} size={30} onClick={() => save({ color: c }, 'Warna diganti')} aria-label={`Warna ${c}`} style={{ color: '#fff', cursor: 'pointer' }}>
                {me.color === c && <CheckIcon size={12} />}
              </ColorSwatch>
            ))}
          </Group>
        </div>
        <Group align="flex-end" wrap="nowrap">
          <TextInput label="Nama tampilan" value={name} onChange={(e) => setName(e.currentTarget.value)} maxLength={40} style={{ flex: 1 }} />
          <Button variant="default" onClick={() => save({ display_name: name }, 'Nama disimpan')}>Simpan</Button>
        </Group>
        <div>
          <Text size="sm" fw={500}>PIN {me.has_pin ? '(aktif)' : '(belum ada)'}</Text>
          <Text size="xs" c="dimmed" mb={6}>4 angka. Kalau aktif, masuk dari perangkat lain perlu PIN.</Text>
          <Group>
            <PinInput length={4} type="number" mask value={pin} onChange={setPin} aria-label="PIN baru" />
            <Button variant="default" disabled={pin.length !== 4} onClick={() => { save({ pin }, 'PIN disimpan'); setPin(''); }}>Pasang</Button>
            {me.has_pin && <Button variant="subtle" color="red" onClick={() => save({ pin: '' }, 'PIN dihapus')}>Hapus PIN</Button>}
          </Group>
        </div>
      </Stack>
    </Paper>
  );
}

export default function ProfilePage() {
  const { username } = useParams();
  const { user, config, version, refresh } = useAuth();
  const { open } = useActivityEditor();
  const [p, setP] = useState(null);
  const [err, setErr] = useState('');
  const [metric, setMetric] = useState('points');

  useEffect(() => {
    let live = true;
    setErr('');
    api(`/users/${encodeURIComponent(username)}`).then((r) => live && setP(r)).catch((e) => live && setErr(e.message));
    return () => { live = false; };
  }, [username, version]);

  if (err) return <Text c="red">{err}</Text>;
  if (!p || !config) return <Stack><Skeleton h={140} radius="lg" /><Skeleton h={300} radius="lg" /></Stack>;

  const isMe = p.id === user.id;
  const chart = p.weekly.map((w) => ({ week: dateShort(w.week), points: w.points, elevation: w.elevation, distance: w.distance }));
  const metricMeta = { points: ['Poin', 'jungle.6'], elevation: ['Elevasi (m)', 'teal.6'], distance: ['Jarak (km)', 'blue.6'] }[metric];

  return (
    <Grid gutter="lg">
      <Grid.Col span={12}>
        <Paper p="lg">
          <Group justify="space-between" align="flex-start">
            <Group gap="md" wrap="nowrap">
              <UserAvatar user={p} size={72} />
              <div>
                <Title order={1} fz={{ base: 32, sm: 42 }} lh={1}>{p.display_name}</Title>
                <Text c="dimmed">@{p.username}</Text>
                <Group gap={6} mt={6}>
                  <Badge leftSection={<IconFlame size={12} />} color="orange" variant="light">{p.week_streak} minggu beruntun</Badge>
                  <Badge color="gray" variant="light">{p.day_streak} hari beruntun</Badge>
                  <Badge color="jungle" variant="light">{p.badges_earned}/{p.badges_total} lencana</Badge>
                </Group>
              </div>
            </Group>
          </Group>
          <SimpleGrid cols={{ base: 2, sm: 4 }} mt="lg">
            <Stat label="Poin sejak program" value={int(p.program.points)} hint={`${int(p.totals.points)} total`} />
            <Stat label="Sesi sejak program" value={p.program.sessions} hint={`${p.program.strength} strength`} />
            <Stat label="Jarak total" value={km(p.totals.distance_km)} unit="km" />
            <Stat label="Elevasi total" value={int(p.totals.elevation_m)} unit="m" />
          </SimpleGrid>
        </Paper>
      </Grid.Col>

      <Grid.Col span={{ base: 12, md: 7 }}>
        <Stack gap="lg">
          <Prediction p={p.prediction} race={config.race} />
          <Paper p="lg">
            <Group justify="space-between" mb="md">
              <Text fw={700}>8 minggu terakhir</Text>
              <SegmentedControl size="xs" value={metric} onChange={setMetric} data={[{ value: 'points', label: 'Poin' }, { value: 'elevation', label: 'Elevasi' }, { value: 'distance', label: 'Jarak' }]} />
            </Group>
            <BarChart h={220} data={chart} dataKey="week" series={[{ name: metric, label: metricMeta[0], color: metricMeta[1] }]} tickLine="none" gridAxis="y" barProps={{ radius: 6 }} />
          </Paper>
          <Stack gap="sm">
            <Text fw={700}>Aktivitas terakhir</Text>
            {p.recent.map((a) => <ActivityCard key={a.id} a={{ ...a, username: null }} me={user} showUser={false} onChange={refresh} onEdit={open} />)}
            {!p.recent.length && <Text c="dimmed" size="sm">Belum ada aktivitas.</Text>}
          </Stack>
        </Stack>
      </Grid.Col>

      <Grid.Col span={{ base: 12, md: 5 }}>
        <Stack gap="lg">
          <Paper p="lg">
            <Text fw={700} mb="md">Lencana</Text>
            <SimpleGrid cols={{ base: 3 }} spacing="sm">
              {p.badges.map((b) => {
                const Icon = BADGE_ICONS[b.icon] || BADGE_ICONS.medal;
                return (
                  <Tooltip key={b.id} label={b.earned ? `${b.desc} · didapat ${dateShort(b.earned)}` : b.desc} withArrow multiline w={200}>
                    <div className={'badge-tile' + (b.earned ? '' : ' locked')} tabIndex={0}>
                      <div className="badge-icon"><Icon size={26} /></div>
                      <Text size="xs" fw={700} lh={1.2}>{b.name}</Text>
                    </div>
                  </Tooltip>
                );
              })}
            </SimpleGrid>
          </Paper>
          <MountainCard m={p.mountain} title="Pendakian pribadi" />
          {isMe && <Settings me={user} onSaved={refresh} />}
        </Stack>
      </Grid.Col>
    </Grid>
  );
}
