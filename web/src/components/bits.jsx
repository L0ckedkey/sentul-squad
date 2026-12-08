import { Avatar, Badge, Group, Paper, Progress, Stack, Text, Tooltip } from '@mantine/core';
import { IconFlag } from '@tabler/icons-react';
import { TYPES, daysUntil, dateLong, initials, int } from '../lib/format.js';

export function UserAvatar({ user, size = 32 }) {
  return (
    <Avatar size={size} radius="xl" styles={{ placeholder: { background: user.color, color: '#fff', fontWeight: 700, fontSize: size * 0.38 } }}>
      {initials(user.display_name || user.username)}
    </Avatar>
  );
}

export function TypeBadge({ type, size = 'sm' }) {
  const t = TYPES[type] || TYPES.other;
  const Icon = t.icon;
  return <Badge size={size} variant="light" color={t.color} leftSection={<Icon size={12} />}>{t.label}</Badge>;
}

// The race number bib: countdown + race spec
export function RaceBib({ config, compact = false }) {
  if (!config) return null;
  const r = config.race;
  const days = daysUntil(config.today, r.date);
  const label = days > 0 ? 'hari lagi' : days === 0 ? 'HARI INI' : 'selesai';
  const total = daysUntil(config.trainingStart, r.date);
  const done = Math.min(100, Math.max(0, ((total - Math.max(days, 0)) / total) * 100));
  return (
    <div className="bib" style={{ padding: compact ? '22px 20px 16px' : '26px 24px 20px' }}>
      <Group justify="space-between" align="flex-start" wrap="nowrap">
        <div>
          <Text size="xs" fw={700} tt="uppercase" c="#2c7731" style={{ letterSpacing: '.08em' }}>{r.name}</Text>
          <Group gap={8} align="baseline" mt={6}>
            <span className="bib-days num">{days > 0 ? days : days === 0 ? 0 : '✓'}</span>
            <Text fw={700} size="lg">{label}</Text>
          </Group>
        </div>
        <IconFlag size={28} color="#2c7731" />
      </Group>
      <Group gap={6} mt="sm">
        <Badge color="dark" radius="sm">{r.category}</Badge>
        <Badge color="#dcebdc" c="#1d6726" radius="sm">+{int(r.gainM)} m</Badge>
        <Badge color="#ffe3cc" c="#b34a00" radius="sm">COT {r.cotHours} jam</Badge>
      </Group>
      <Text size="sm" mt="xs" c="#555">{dateLong(r.date)} · Sentul, Bogor</Text>
      <Progress value={done} mt="md" size="sm" color="jungle" radius="xl" styles={{ root: { background: '#e6eae1' } }} />
      <Text size="xs" c="#666" mt={4}>Program latihan {Math.round(done)}% berjalan</Text>
    </div>
  );
}

// Virtual climb: a ridge with a climber marker
export function MountainCard({ m, title = 'Pendakian virtual squad', subtitle }) {
  if (!m) return null;
  const pct = m.pct / 100;
  // path along the ridge from left foot to summit
  const x = 20 + pct * 200;
  const y = 130 - pct * 100;
  return (
    <Paper p="lg">
      <Group justify="space-between" align="flex-start">
        <div>
          <Text fw={700}>{title}</Text>
          <Text size="sm" c="dimmed">{subtitle || 'Total elevasi sejak program mulai'}</Text>
        </div>
        {m.lap > 0 && <Badge color="lime" c="dark">Putaran {m.lap + 1}</Badge>}
      </Group>
      <div className="mtn">
        <svg viewBox="0 0 320 150" role="img" aria-label={`${int(m.current)} dari ${int(m.next.m)} meter menuju ${m.next.name}`}>
          <defs>
            <linearGradient id="mg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#36863a" /><stop offset="1" stopColor="#14361f" /></linearGradient>
          </defs>
          <path d="M150 150 L250 60 L320 120 L320 150Z" fill="#8bc08d" opacity=".35" />
          <path d="M0 150 L20 130 L220 30 L300 150Z" fill="url(#mg)" />
          <path d="M220 30 L200 40 L212 48 L222 40 L232 50 L240 46Z" fill="#fff" opacity=".9" />
          <path d="M20 130 L220 30" stroke="#9be15d" strokeWidth="3" strokeDasharray="2 6" strokeLinecap="round" />
          <path d={`M20 130 L${x} ${y}`} stroke="#9be15d" strokeWidth="4" strokeLinecap="round" />
          <circle cx={x} cy={y} r="8" fill="#9be15d" stroke="#14361f" strokeWidth="3" />
          <line x1="220" y1="30" x2="220" y2="10" stroke="currentColor" strokeWidth="2" />
          <path d="M220 10 L236 15 L220 20Z" fill="#e8590c" />
        </svg>
      </div>
      <Group justify="space-between" mt={6}>
        <div>
          <Text className="num" fw={700} fz={30} lh={1}>{int(m.current)} m</Text>
          <Text size="xs" c="dimmed">{m.reached.m ? `Lewat ${m.reached.name}` : 'Dari basecamp'}</Text>
        </div>
        <Stack gap={0} align="flex-end">
          <Text fw={600}>{m.next.name}</Text>
          <Text size="xs" c="dimmed">{int(m.next.m)} m · kurang {int(m.next.m - m.current)} m</Text>
        </Stack>
      </Group>
    </Paper>
  );
}

export function Stat({ label, value, unit, hint }) {
  return (
    <div>
      <Text size="xs" c="dimmed" fw={600}>{label}</Text>
      <Group gap={4} align="baseline" wrap="nowrap">
        <Text className="num" fw={700} fz={28} lh={1.1}>{value}</Text>
        {unit && <Text size="sm" c="dimmed">{unit}</Text>}
      </Group>
      {hint && <Text size="xs" c="dimmed">{hint}</Text>}
    </div>
  );
}

export function KudosNames({ names, children }) {
  if (!names) return children;
  return <Tooltip label={`Semangat dari ${names}`} withArrow>{children}</Tooltip>;
}
