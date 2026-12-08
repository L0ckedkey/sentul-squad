import { useEffect, useState } from 'react';
import {
  Button, Checkbox, Group, Modal, NumberInput, SimpleGrid, Stack, Text, TextInput, Textarea, UnstyledButton,
} from '@mantine/core';
import { DatePickerInput, TimeInput } from '@mantine/dates';
import { notifications } from '@mantine/notifications';
import { api } from '../lib/api.js';
import {
  TYPES, STRENGTH_EXERCISES, ON_FOOT, parseDurInput, durInput, ymd, parseYmd, points,
} from '../lib/format.js';

const EX_PREFIX = 'Latihan: ';
const blank = (date) => ({ date, start_time: '', type: 'trail', title: '', distance_km: '', elevation_m: '', duration: '', moving: '', avg_hr: '', notes: '', exercises: [] });

function fromActivity(a) {
  let notes = a.notes || '';
  let exercises = [];
  if (notes.startsWith(EX_PREFIX)) {
    const [first, ...rest] = notes.split('\n');
    exercises = first.slice(EX_PREFIX.length).split(', ').filter(Boolean);
    notes = rest.join('\n');
  }
  return {
    date: a.date, start_time: a.start_time || '', type: a.type, title: a.title || '',
    distance_km: a.distance_km || '', elevation_m: a.elevation_m || '',
    duration: durInput(a.duration_s), moving: durInput(a.moving_s), avg_hr: a.avg_hr || '', notes, exercises,
  };
}

export default function ActivityModal({ opened, onClose, initial, onSaved }) {
  const editing = initial && typeof initial === 'object' ? initial : null;
  const [f, setF] = useState(blank(ymd(new Date())));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!opened) return;
    setF(editing ? fromActivity(editing) : blank(typeof initial === 'string' ? initial : ymd(new Date())));
  }, [opened]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v?.currentTarget ? v.currentTarget.value : v }));
  const isStrength = f.type === 'strength';
  const showDistance = !isStrength && f.type !== 'other' || Number(f.distance_km) > 0;
  const payload = {
    date: f.date,
    start_time: f.start_time || null,
    type: f.type,
    title: f.title || (isStrength ? 'Strength training' : TYPES[f.type].label),
    distance_km: isStrength ? 0 : Number(f.distance_km) || 0,
    elevation_m: ON_FOOT.has(f.type) ? Number(f.elevation_m) || 0 : 0,
    duration_s: parseDurInput(f.duration),
    moving_s: parseDurInput(f.moving) || null,
    avg_hr: Number(f.avg_hr) || null,
    notes: [isStrength && f.exercises.length ? EX_PREFIX + f.exercises.join(', ') : null, f.notes].filter(Boolean).join('\n') || null,
  };

  async function save() {
    if (!payload.duration_s && !payload.distance_km) {
      notifications.show({ color: 'red', message: 'Isi minimal durasi atau jarak' });
      return;
    }
    setBusy(true);
    try {
      const r = editing
        ? await api(`/activities/${editing.id}`, { method: 'PATCH', body: payload })
        : await api('/activities', { method: 'POST', body: payload });
      notifications.show({ color: 'jungle', title: editing ? 'Tersimpan' : 'Mantap!', message: `+${r.points} poin` });
      onSaved?.();
      onClose();
    } catch (e) {
      notifications.show({ color: 'red', message: e.message });
    } finally { setBusy(false); }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={<Text fw={700} fz="lg">{editing ? 'Edit aktivitas' : 'Catat aktivitas'}</Text>} size="lg" radius="lg">
      <Stack gap="md">
        <SimpleGrid cols={{ base: 4 }} spacing={8}>
          {Object.entries(TYPES).map(([k, t]) => {
            const Icon = t.icon;
            const active = f.type === k;
            return (
              <UnstyledButton key={k} onClick={() => set('type')(k)} aria-pressed={active}
                style={{
                  borderRadius: 12, padding: '10px 4px', textAlign: 'center', minHeight: 64,
                  border: `1.5px solid ${active ? 'var(--mantine-color-jungle-6)' : 'var(--mantine-color-default-border)'}`,
                  background: active ? 'var(--mantine-color-jungle-light)' : 'transparent',
                }}>
                <Icon size={22} color={`var(--mantine-color-${t.color}-6)`} />
                <Text size="xs" fw={600} mt={2}>{t.label}</Text>
              </UnstyledButton>
            );
          })}
        </SimpleGrid>

        <SimpleGrid cols={{ base: 2 }}>
          <DatePickerInput label="Tanggal" value={parseYmd(f.date)} onChange={(d) => d && set('date')(ymd(d))} valueFormat="D MMM YYYY" maxDate={new Date()} />
          <TimeInput label="Jam mulai" value={f.start_time} onChange={set('start_time')} />
        </SimpleGrid>

        <TextInput label="Judul" placeholder={isStrength ? 'Sirkuit kaki' : 'Cisadon pagi'} value={f.title} onChange={set('title')} maxLength={120} />

        {showDistance && (
          <SimpleGrid cols={{ base: 2 }}>
            <NumberInput label="Jarak" rightSection={<Text size="xs" c="dimmed">km</Text>} decimalScale={2} min={0} value={f.distance_km} onChange={set('distance_km')} />
            {ON_FOOT.has(f.type) && <NumberInput label="Elevasi naik" rightSection={<Text size="xs" c="dimmed">m</Text>} min={0} value={f.elevation_m} onChange={set('elevation_m')} />}
          </SimpleGrid>
        )}

        <SimpleGrid cols={{ base: isStrength ? 1 : 2 }}>
          <TextInput label="Durasi total" description="1:30:00, 1:30, atau 45 (menit)" value={f.duration} onChange={set('duration')} />
          {!isStrength && <TextInput label="Waktu bergerak" description="Opsional, buat meter ngetem" value={f.moving} onChange={set('moving')} />}
        </SimpleGrid>

        {isStrength && (
          <Checkbox.Group label="Latihan yang dikerjain" value={f.exercises} onChange={set('exercises')}>
            <SimpleGrid cols={{ base: 1, xs: 2 }} spacing={6} mt={6}>
              {STRENGTH_EXERCISES.map((e) => <Checkbox key={e} value={e} label={e} />)}
            </SimpleGrid>
          </Checkbox.Group>
        )}

        {!isStrength && <NumberInput label="HR rata-rata" description="Opsional" min={40} max={230} value={f.avg_hr} onChange={set('avg_hr')} w={{ base: '100%', xs: '50%' }} />}
        <Textarea label="Catatan" placeholder="Lutut aman, turunan licin…" autosize minRows={2} value={f.notes} onChange={set('notes')} maxLength={900} />

        <Group justify="space-between">
          <Text size="sm" c="dimmed">≈ <b>{points(payload)}</b> poin</Text>
          <Group>
            <Button variant="default" onClick={onClose}>Batal</Button>
            <Button onClick={save} loading={busy}>Simpan</Button>
          </Group>
        </Group>
      </Stack>
    </Modal>
  );
}
