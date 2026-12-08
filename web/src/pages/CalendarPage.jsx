import { useEffect, useMemo, useState } from 'react';
import {
  ActionIcon, Button, Chip, Drawer, Grid, Group, Paper, RingProgress, ScrollArea, Skeleton, Stack, Text, Title,
} from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconChevronLeft, IconChevronRight, IconFlag, IconPlus, IconFlame } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../auth.jsx';
import { useActivityEditor } from '../App.jsx';
import { TYPES, dateLong, initials, int, monthName, parseYmd, ymd } from '../lib/format.js';
import { RaceBib, MountainCard, UserAvatar } from '../components/bits.jsx';
import ActivityCard from '../components/ActivityCard.jsx';

const WD = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function gridRange(month) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const end = new Date(last); end.setDate(last.getDate() + (6 - ((last.getDay() + 6) % 7)));
  const days = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) days.push(ymd(d));
  return { from: ymd(start), to: ymd(end), days };
}

export default function CalendarPage() {
  const { user, config, version, refresh } = useAuth();
  const { open } = useActivityEditor();
  const today = config?.today || ymd(new Date());
  const [month, setMonth] = useState(() => { const d = parseYmd(today); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [acts, setActs] = useState(null);
  const [squad, setSquad] = useState(null);
  const [shown, setShown] = useState(null); // usernames shown; null = all
  const [day, setDay] = useState(null);
  const mobile = useMediaQuery('(max-width: 48em)');
  const range = useMemo(() => gridRange(month), [month]);

  useEffect(() => {
    let live = true;
    api(`/activities?from=${range.from}&to=${range.to}`).then((r) => live && setActs(r)).catch(() => live && setActs([]));
    return () => { live = false; };
  }, [range.from, range.to, version]);
  useEffect(() => { api('/users').then(setSquad).catch(() => setSquad({ users: [] })); }, [version]);

  const visible = useMemo(() => (acts || []).filter((a) => !shown || shown.includes(a.username)), [acts, shown]);
  const byDay = useMemo(() => {
    const m = {};
    for (const a of visible) (m[a.date] ||= []).push(a);
    return m;
  }, [visible]);

  const me = squad?.users.find((u) => u.id === user.id);
  const target = config?.weeklyTarget || 3;
  const weekTop = [...(squad?.users || [])].sort((a, b) => b.week.points - a.week.points).slice(0, 5);
  const recent = [...(acts || [])].sort((a, b) => (b.date + (b.start_time || '')).localeCompare(a.date + (a.start_time || ''))).slice(0, 4);
  const dayActs = day ? (acts || []).filter((a) => a.date === day) : [];
  const race = config?.race.date;
  const shift = (n) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));

  return (
    <Grid gutter="lg">
      <Grid.Col span={{ base: 12, lg: 8.5 }}>
        <Paper p={{ base: 'sm', sm: 'lg' }}>
          <Group justify="space-between" mb="md" wrap="nowrap">
            <Title order={2} fz={{ base: 28, sm: 36 }}>{monthName(month.getMonth())} <Text span inherit c="dimmed">{month.getFullYear()}</Text></Title>
            <Group gap={6} wrap="nowrap">
              <Button variant="default" size="xs" onClick={() => { const d = parseYmd(today); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); }}>Hari ini</Button>
              <ActionIcon variant="default" size="lg" onClick={() => shift(-1)} aria-label="Bulan sebelumnya"><IconChevronLeft size={18} /></ActionIcon>
              <ActionIcon variant="default" size="lg" onClick={() => shift(1)} aria-label="Bulan berikutnya"><IconChevronRight size={18} /></ActionIcon>
            </Group>
          </Group>

          {squad && squad.users.length > 1 && (
            <ScrollArea type="never" mb="md">
              <Group gap={6} wrap="nowrap">
                <Chip size="xs" checked={!shown} onChange={() => setShown(null)}>Semua</Chip>
                {squad.users.map((u) => {
                  const on = !shown || shown.includes(u.username);
                  return (
                    <Chip key={u.id} size="xs" color={u.color} checked={!!shown && shown.includes(u.username)} variant={on ? 'light' : 'outline'}
                      onChange={() => setShown((s) => {
                        const cur = s || [];
                        const next = cur.includes(u.username) ? cur.filter((x) => x !== u.username) : [...cur, u.username];
                        return next.length ? next : null;
                      })}>
                      {u.display_name}
                    </Chip>
                  );
                })}
              </Group>
            </ScrollArea>
          )}

          <div className="cal">
            {WD.map((d) => <div key={d} className="cal-head">{d}</div>)}
            {!acts && range.days.map((d) => <Skeleton key={d} h={mobile ? 58 : 108} radius={10} />)}
            {acts && range.days.map((d) => {
              const list = byDay[d] || [];
              const out = parseYmd(d).getMonth() !== month.getMonth();
              const cls = ['cal-cell', out && 'out', d === today && 'today', d === race && 'race', !list.length && d < today && 'past-empty'].filter(Boolean).join(' ');
              return (
                <button key={d} className={cls} onClick={() => setDay(d)} aria-label={`${dateLong(d)}, ${list.length} aktivitas`}>
                  <Group justify="space-between" wrap="nowrap" gap={2}>
                    <span className="cal-day">{parseYmd(d).getDate()}</span>
                    {d === race && <IconFlag size={14} color="#9be15d" />}
                  </Group>
                  {d === race && !mobile && <Text size="xs" fw={700} c="#9be15d">RACE DAY</Text>}
                  {list.slice(0, 3).map((a) => {
                    const Icon = (TYPES[a.type] || TYPES.other).icon;
                    return (
                      <div key={a.id} className="chip-row">
                        <span className="chip-dot" style={{ background: a.color }}>{initials(a.display_name || a.username)}</span>
                        <Icon size={13} style={{ flex: 'none', opacity: 0.7 }} />
                        <span className="chip-text">{a.distance_km > 0 ? `${Math.round(a.distance_km * 10) / 10}k` : (TYPES[a.type] || TYPES.other).label}</span>
                      </div>
                    );
                  })}
                  {list.length > 3 && <Text size="xs" c="dimmed" className="chip-row">+{list.length - 3} lagi</Text>}
                  <div className="dots">{list.slice(0, 6).map((a) => <span key={a.id} className="dot" style={{ background: a.color }} />)}</div>
                </button>
              );
            })}
          </div>
          {acts && !acts.length && <Text c="dimmed" ta="center" mt="md" size="sm">Belum ada aktivitas bulan ini. Klik tanggal atau tombol Catat buat mulai.</Text>}
        </Paper>
      </Grid.Col>

      <Grid.Col span={{ base: 12, lg: 3.5 }}>
        <Stack gap="lg">
          <RaceBib config={config} />

          <Paper p="lg">
            <Group wrap="nowrap" gap="md">
              <RingProgress size={92} thickness={10} roundCaps
                sections={[{ value: Math.min(100, ((me?.week.sessions || 0) / target) * 100), color: 'jungle' }]}
                label={<Text ta="center" className="num" fw={800} fz={24}>{me?.week.sessions || 0}/{target}</Text>} />
              <div>
                <Text fw={700}>Sesi minggu ini</Text>
                <Text size="sm" c="dimmed">{(me?.week.sessions || 0) >= target ? 'Target tercapai, mantap.' : `Kurang ${target - (me?.week.sessions || 0)} sesi lagi`}</Text>
                <Group gap={4} mt={4}><IconFlame size={16} color="#e8590c" /><Text size="sm" fw={600}>{me?.week_streak || 0} minggu beruntun</Text></Group>
              </div>
            </Group>
          </Paper>

          <MountainCard m={squad?.mountain} />

          <Paper p="lg">
            <Group justify="space-between" mb="sm">
              <Text fw={700}>Top minggu ini</Text>
              <Text component={Link} to="/skor" size="sm" c="jungle">Lihat semua</Text>
            </Group>
            <Stack gap={10}>
              {weekTop.map((u, i) => (
                <Group key={u.id} justify="space-between" wrap="nowrap">
                  <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
                    <Text className="num" fw={800} w={16} c={i === 0 ? 'orange' : 'dimmed'}>{i + 1}</Text>
                    <UserAvatar user={u} size={28} />
                    <Text size="sm" fw={600} truncate component={Link} to={`/u/${encodeURIComponent(u.username)}`} style={{ color: 'inherit', textDecoration: 'none' }}>{u.display_name}</Text>
                  </Group>
                  <Text className="num" fw={700}>{int(u.week.points)}</Text>
                </Group>
              ))}
              {squad && !weekTop.length && <Text size="sm" c="dimmed">Belum ada anggota.</Text>}
            </Stack>
          </Paper>

          {recent.length > 0 && (
            <Stack gap="sm">
              <Text fw={700}>Terbaru di squad</Text>
              {recent.map((a) => <ActivityCard key={a.id} a={a} me={user} onChange={refresh} onEdit={open} />)}
            </Stack>
          )}
        </Stack>
      </Grid.Col>

      <Drawer opened={!!day} onClose={() => setDay(null)} position={mobile ? 'bottom' : 'right'} size={mobile ? '85%' : 460} radius={mobile ? 'lg' : 0}
        title={<Text fw={700} fz="lg">{day && dateLong(day)}</Text>}>
        <Stack>
          {day === race && <Paper p="md" bg="var(--forest)" c="white"><Text fw={700}>Hari H {config.race.name}</Text><Text size="sm">Start {config.race.startTime} · COT {config.race.cotHours} jam. Semangat semua!</Text></Paper>}
          {day && day <= today && <Button leftSection={<IconPlus size={16} />} onClick={() => open(day)}>Catat aktivitas di tanggal ini</Button>}
          {dayActs.map((a) => <ActivityCard key={a.id} a={a} me={user} onChange={refresh} onEdit={open} />)}
          {!dayActs.length && <Text c="dimmed" size="sm">{day > today ? 'Tanggal ini belum lewat.' : 'Belum ada yang latihan di hari ini.'}</Text>}
        </Stack>
      </Drawer>
    </Grid>
  );
}
