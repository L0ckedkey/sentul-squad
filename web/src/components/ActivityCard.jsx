import { useState } from 'react';
import { ActionIcon, Badge, Button, Group, Paper, Popover, Stack, Text, Tooltip } from '@mantine/core';
import { IconPencil, IconThumbUp, IconTrash } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { notifications } from '@mantine/notifications';
import { api } from '../lib/api.js';
import { ON_FOOT, dur, km, int } from '../lib/format.js';
import { TypeBadge, UserAvatar, KudosNames } from './bits.jsx';

export default function ActivityCard({ a, me, onChange, onEdit, showUser = true }) {
  const mine = me && a.user_id === me.id;
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const ratio = a.moving_s && a.duration_s ? a.moving_s / a.duration_s : null;

  async function kudos() {
    setBusy(true);
    try { await api(`/activities/${a.id}/kudos`, { method: 'POST' }); onChange?.(); }
    catch (e) { notifications.show({ color: 'red', message: e.message }); }
    finally { setBusy(false); }
  }
  async function remove() {
    try { await api(`/activities/${a.id}`, { method: 'DELETE' }); setConfirm(false); onChange?.(); }
    catch (e) { notifications.show({ color: 'red', message: e.message }); }
  }

  return (
    <Paper p="md" radius="lg">
      <Group justify="space-between" align="flex-start" wrap="nowrap">
        <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
          {showUser && a.username && <UserAvatar user={a} size={38} />}
          <div style={{ minWidth: 0 }}>
            {showUser && a.username && (
              <Text fw={700} size="sm" component={Link} to={`/u/${encodeURIComponent(a.username)}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                {a.display_name || a.username}
              </Text>
            )}
            <Text size="sm" truncate>{a.title || '—'}{a.start_time ? <Text span c="dimmed" size="sm"> · {a.start_time}</Text> : null}</Text>
          </div>
        </Group>
        <Stack gap={4} align="flex-end" style={{ flex: 'none' }}>
          <TypeBadge type={a.type} />
          <Badge variant="filled" color="dark" size="sm">+{a.points} poin</Badge>
        </Stack>
      </Group>

      <Group gap="lg" mt="sm" wrap="wrap">
        {a.distance_km > 0 && <Text size="sm"><b className="num" style={{ fontSize: 18 }}>{km(a.distance_km)}</b> km</Text>}
        {ON_FOOT.has(a.type) && a.elevation_m > 0 && <Text size="sm"><b className="num" style={{ fontSize: 18 }}>+{int(a.elevation_m)}</b> m</Text>}
        {a.duration_s > 0 && <Text size="sm"><b className="num" style={{ fontSize: 18 }}>{dur(a.duration_s, { short: true })}</b></Text>}
        {ratio && (
          <Tooltip label="Waktu bergerak dibanding total waktu" withArrow>
            <Text size="sm" c={ratio >= 0.85 ? 'jungle' : ratio >= 0.7 ? 'yellow.7' : 'red'}>gerak {Math.round(ratio * 100)}%</Text>
          </Tooltip>
        )}
        {a.avg_hr ? <Text size="sm" c="dimmed">HR {Math.round(a.avg_hr)}</Text> : null}
      </Group>
      {a.notes && <Text size="sm" c="dimmed" mt={6} style={{ whiteSpace: 'pre-wrap' }}>{a.notes}</Text>}

      <Group justify="space-between" mt="sm">
        <KudosNames names={a.kudos_by}>
          {mine || !me ? (
            <Text size="sm" c="dimmed">{a.kudos ? `${a.kudos} semangat` : ''}</Text>
          ) : (
            <Button size="xs" variant={a.kudoed ? 'filled' : 'light'} color="lime" c={a.kudoed ? 'dark' : undefined}
              leftSection={<IconThumbUp size={14} />} onClick={kudos} loading={busy}>
              {a.kudoed ? 'Disemangatin' : 'Semangatin'}{a.kudos ? ` · ${a.kudos}` : ''}
            </Button>
          )}
        </KudosNames>
        {mine && (
          <Group gap={4}>
            <ActionIcon variant="subtle" color="gray" aria-label="Edit" onClick={() => onEdit?.(a)}><IconPencil size={16} /></ActionIcon>
            <Popover opened={confirm} onChange={setConfirm} withArrow>
              <Popover.Target>
                <ActionIcon variant="subtle" color="red" aria-label="Hapus" onClick={() => setConfirm((o) => !o)}><IconTrash size={16} /></ActionIcon>
              </Popover.Target>
              <Popover.Dropdown>
                <Text size="sm" mb="xs">Hapus aktivitas ini?</Text>
                <Group gap="xs"><Button size="xs" color="red" onClick={remove}>Hapus</Button><Button size="xs" variant="default" onClick={() => setConfirm(false)}>Batal</Button></Group>
              </Popover.Dropdown>
            </Popover>
          </Group>
        )}
      </Group>
    </Paper>
  );
}
