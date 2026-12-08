import { useEffect, useState } from 'react';
import { Group, Paper, SegmentedControl, SimpleGrid, Skeleton, Stack, Table, Text, Title } from '@mantine/core';
import { IconCrown, IconStairsUp, IconBarbell, IconRoute, IconFlame } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../auth.jsx';
import { dateShort, km, int } from '../lib/format.js';
import { UserAvatar } from '../components/bits.jsx';

const PERIODS = [
  { value: 'week', label: 'Minggu ini' },
  { value: 'month', label: 'Bulan ini' },
  { value: 'program', label: 'Program' },
  { value: 'all', label: 'Semua' },
];
const PODIUM_H = [150, 118, 96];
const PODIUM_BG = ['#9be15d', '#dfe7da', '#f3c89f'];

function Highlight({ icon: Icon, title, row, value }) {
  return (
    <Paper p="md">
      <Group gap="sm" wrap="nowrap">
        <Icon size={26} color="#2c7731" style={{ flex: 'none' }} />
        <div style={{ minWidth: 0 }}>
          <Text size="xs" c="dimmed" fw={600}>{title}</Text>
          <Text fw={700} truncate>{row ? row.display_name : '—'}</Text>
          <Text size="sm" className="num">{row ? value : ''}</Text>
        </div>
      </Group>
    </Paper>
  );
}

export default function LeaderboardPage() {
  const { user, version } = useAuth();
  const [period, setPeriod] = useState('week');
  const [data, setData] = useState(null);

  useEffect(() => {
    let live = true;
    setData(null);
    api(`/leaderboard?period=${period}`).then((r) => live && setData(r)).catch(() => live && setData({ rows: [] }));
    return () => { live = false; };
  }, [period, version]);

  const rows = data?.rows || [];
  const best = (f) => rows.reduce((m, r) => (r[f] > (m?.[f] || 0) ? r : m), null);
  const podium = rows.slice(0, 3);
  const order = [1, 0, 2].filter((i) => podium[i]);

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={1} fz={{ base: 34, sm: 44 }}>Papan skor</Title>
          {data?.from && data.from !== '0000-00-00' && <Text c="dimmed">Sejak {dateShort(data.from)}</Text>}
        </div>
        <SegmentedControl data={PERIODS} value={period} onChange={setPeriod} />
      </Group>

      {!data && <Skeleton h={260} radius="lg" />}
      {data && rows.length > 0 && (
        <Paper p="lg">
          <Group justify="center" align="flex-end" gap="md" wrap="nowrap">
            {order.map((i) => {
              const r = podium[i];
              return (
                <Stack key={r.id} align="center" gap={6} style={{ flex: '1 1 0', maxWidth: 180, minWidth: 0 }}>
                  {i === 0 && <IconCrown size={26} color="#f08c00" />}
                  <UserAvatar user={r} size={i === 0 ? 64 : 52} />
                  <Text fw={700} truncate maw="100%" component={Link} to={`/u/${encodeURIComponent(r.username)}`} style={{ color: 'inherit', textDecoration: 'none' }}>{r.display_name}</Text>
                  <div style={{ height: PODIUM_H[i], width: '100%', background: PODIUM_BG[i], borderRadius: '12px 12px 0 0', display: 'grid', placeItems: 'center', color: '#14361f' }}>
                    <div style={{ textAlign: 'center' }}>
                      <Text className="num" fw={800} fz={i === 0 ? 44 : 34} lh={1}>{int(r.points)}</Text>
                      <Text size="xs" fw={600}>poin</Text>
                    </div>
                  </div>
                </Stack>
              );
            })}
          </Group>
        </Paper>
      )}

      {data && rows.length > 0 && (
        <SimpleGrid cols={{ base: 2, md: 4 }}>
          <Highlight icon={IconStairsUp} title="Raja tanjakan" row={best('elevation_m')} value={`+${int(best('elevation_m')?.elevation_m)} m`} />
          <Highlight icon={IconRoute} title="Paling jauh" row={best('distance_km')} value={`${km(best('distance_km')?.distance_km)} km`} />
          <Highlight icon={IconBarbell} title="Kaki baja" row={best('strength')} value={`${best('strength')?.strength || 0} sesi strength`} />
          <Highlight icon={IconFlame} title="Streak terpanjang" row={best('week_streak')} value={`${best('week_streak')?.week_streak || 0} minggu`} />
        </SimpleGrid>
      )}

      {data && (
        <Paper p={0} style={{ overflow: 'hidden' }}>
          <Table.ScrollContainer minWidth={620}>
            <Table verticalSpacing="sm" horizontalSpacing="md" highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th w={40}>#</Table.Th><Table.Th>Nama</Table.Th>
                  <Table.Th ta="right">Poin</Table.Th><Table.Th ta="right">Jarak</Table.Th><Table.Th ta="right">Elevasi</Table.Th>
                  <Table.Th ta="right">Sesi</Table.Th><Table.Th ta="right">Strength</Table.Th><Table.Th ta="right">Streak</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {rows.map((r, i) => (
                  <Table.Tr key={r.id} bg={r.id === user.id ? 'var(--mantine-color-jungle-light)' : undefined}>
                    <Table.Td className="num" fw={800}>{i + 1}</Table.Td>
                    <Table.Td>
                      <Group gap="sm" wrap="nowrap">
                        <UserAvatar user={r} size={28} />
                        <Text fw={600} size="sm" component={Link} to={`/u/${encodeURIComponent(r.username)}`} style={{ color: 'inherit', textDecoration: 'none' }}>{r.display_name}</Text>
                      </Group>
                    </Table.Td>
                    <Table.Td ta="right" className="num" fw={800} fz="lg">{int(r.points)}</Table.Td>
                    <Table.Td ta="right" style={{ whiteSpace: 'nowrap' }}>{km(r.distance_km)} km</Table.Td>
                    <Table.Td ta="right" style={{ whiteSpace: 'nowrap' }}>+{int(r.elevation_m)} m</Table.Td>
                    <Table.Td ta="right">{r.sessions}</Table.Td>
                    <Table.Td ta="right">{r.strength}</Table.Td>
                    <Table.Td ta="right" style={{ whiteSpace: 'nowrap' }}>{r.week_streak} mgg</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
          {!rows.length && <Text c="dimmed" ta="center" p="lg">Belum ada data.</Text>}
        </Paper>
      )}

      <Text size="xs" c="dimmed">
        Poin: 5 tiap sesi · lari 2/km · trail 2,5/km · hiking 1/km · jalan 0,5/km · renang 4/km · sepeda 0,3/km · tiap 10 m naik +1 · strength 15 (+5 kalau ≥30 menit).
      </Text>
    </Stack>
  );
}
