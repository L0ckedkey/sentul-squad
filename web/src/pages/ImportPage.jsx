import { useMemo, useState } from 'react';
import {
  Accordion, Badge, Button, Checkbox, Grid, Group, Paper, ScrollArea, Select, SimpleGrid, Stack, Switch, Table, Text, Title,
} from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { Dropzone } from '@mantine/dropzone';
import { notifications } from '@mantine/notifications';
import { IconFileSpreadsheet, IconUpload } from '@tabler/icons-react';
import { api } from '../lib/api.js';
import { useAuth } from '../auth.jsx';
import { readCsv, detectFormat, parseGarmin, parseStrava, parseGeneric, guessMapping } from '../lib/importers.js';
import { TYPE_OPTIONS, dateShort, dur, km, int, ymd } from '../lib/format.js';
import { TypeBadge } from '../components/bits.jsx';

const FORMAT_LABEL = { garmin: 'Garmin Connect', strava: 'Strava', generic: 'CSV lain' };

function Mapping({ header, map, setMap }) {
  const cols = [{ value: '', label: '— tidak ada —' }, ...header.map((h, i) => ({ value: String(i), label: h || `Kolom ${i + 1}` }))];
  const sel = (k, label, opts = {}) => (
    <Select label={label} data={cols} value={map[k] ?? ''} onChange={(v) => setMap((m) => ({ ...m, [k]: v || null }))} allowDeselect={false} searchable {...opts} />
  );
  const unit = (k, label, data) => <Select label={label} data={data} value={map[k]} onChange={(v) => setMap((m) => ({ ...m, [k]: v }))} allowDeselect={false} />;
  return (
    <Paper p="lg">
      <Text fw={700}>Cocokkan kolom</Text>
      <Text size="sm" c="dimmed" mb="md">Format file ini nggak dikenali otomatis. Pilih kolom yang sesuai, preview di bawah langsung update.</Text>
      <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }}>
        {sel('date', 'Tanggal / waktu mulai', { required: true })}
        {unit('dateFormat', 'Format tanggal', [{ value: 'dmy', label: 'DD/MM/YYYY' }, { value: 'mdy', label: 'MM/DD/YYYY' }])}
        {sel('time', 'Jam mulai (kalau terpisah)')}
        {sel('title', 'Judul')}
        {sel('type', 'Jenis aktivitas')}
        {unit('fallbackType', 'Jenis kalau kosong', TYPE_OPTIONS)}
        {sel('distance', 'Jarak')}
        {unit('distanceUnit', 'Satuan jarak', [{ value: 'km', label: 'km' }, { value: 'm', label: 'meter' }, { value: 'mi', label: 'mil' }])}
        {sel('elevation', 'Elevasi naik')}
        {unit('elevationUnit', 'Satuan elevasi', [{ value: 'm', label: 'meter' }, { value: 'ft', label: 'feet' }])}
        {sel('duration', 'Durasi total')}
        {unit('durationFormat', 'Format durasi', [{ value: 'clock', label: 'jj:mm:dd' }, { value: 'seconds', label: 'detik' }, { value: 'minutes', label: 'menit' }])}
        {sel('moving', 'Waktu bergerak')}
        {sel('hr', 'HR rata-rata')}
      </SimpleGrid>
    </Paper>
  );
}

export default function ImportPage() {
  const { refresh } = useAuth();
  const [file, setFile] = useState(null); // {name, csv, format}
  const [map, setMap] = useState(null);
  const [overrides, setOverrides] = useState({}); // ext_key -> {include, type}
  const [since, setSince] = useState(null);
  const [showOther, setShowOther] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onDrop(files) {
    const f = files[0];
    if (!f) return;
    const text = await f.text();
    const csv = readCsv(text);
    if (!csv.header.length || !csv.rows.length) { notifications.show({ color: 'red', message: 'File kosong atau bukan CSV' }); return; }
    const format = detectFormat(csv.header);
    setFile({ name: f.name, csv, format });
    setMap(format === 'generic' ? guessMapping(csv.header) : null);
    setOverrides({});
  }

  const parsed = useMemo(() => {
    if (!file) return [];
    try {
      if (file.format === 'garmin') return parseGarmin(file.csv);
      if (file.format === 'strava') return parseStrava(file.csv);
      return map?.date ? parseGeneric(file.csv, map) : [];
    } catch (e) { console.error(e); return []; }
  }, [file, map]);

  const rows = useMemo(() => parsed.map((a) => {
    const o = overrides[a.ext_key] || {};
    const type = o.type || a.type;
    return { ...a, type, include: o.include ?? type !== 'other' };
  }).filter((a) => (!since || a.date >= ymd(since)) && (showOther || a.type !== 'other' || overrides[a.ext_key]?.type)), [parsed, overrides, since, showOther]);

  const chosen = rows.filter((r) => r.include);
  const setRow = (key, patch) => setOverrides((o) => ({ ...o, [key]: { ...o[key], ...patch } }));
  const allOn = rows.length > 0 && chosen.length === rows.length;

  async function doImport() {
    setBusy(true);
    try {
      const r = await api('/activities/bulk', { method: 'POST', body: { activities: chosen } });
      notifications.show({ color: 'jungle', title: 'Import selesai', message: `${r.inserted} baru, ${r.skipped} sudah ada sebelumnya${r.invalid ? `, ${r.invalid} gagal` : ''}` });
      refresh();
      setFile(null);
    } catch (e) {
      notifications.show({ color: 'red', message: e.message });
    } finally { setBusy(false); }
  }

  return (
    <Stack gap="lg">
      <div>
        <Title order={1} fz={{ base: 34, sm: 44 }}>Import aktivitas</Title>
        <Text c="dimmed">Upload CSV dari Garmin, Strava, atau aplikasi lain. Aktivitas yang sudah pernah di-import otomatis dilewati.</Text>
      </div>

      <Grid gutter="lg">
        <Grid.Col span={{ base: 12, md: 7 }}>
          <Dropzone onDrop={onDrop} accept={{ 'text/csv': ['.csv'], 'application/vnd.ms-excel': ['.csv'], 'text/plain': ['.csv'] }} maxFiles={1} maxSize={10 * 1024 * 1024}
            onReject={() => notifications.show({ color: 'red', message: 'Cuma file .csv maksimal 10 MB' })} radius="lg" p="xl">
            <Group justify="center" gap="lg" mih={150} style={{ pointerEvents: 'none' }}>
              <Dropzone.Accept><IconUpload size={48} color="var(--mantine-color-jungle-6)" /></Dropzone.Accept>
              <Dropzone.Reject><IconUpload size={48} color="var(--mantine-color-red-6)" /></Dropzone.Reject>
              <Dropzone.Idle><IconFileSpreadsheet size={48} color="var(--mantine-color-dimmed)" /></Dropzone.Idle>
              <div>
                <Text fz="lg" fw={700}>{file ? file.name : 'Tarik file CSV ke sini'}</Text>
                <Text size="sm" c="dimmed">{file ? `Terdeteksi: ${FORMAT_LABEL[file.format]} · ${parsed.length} baris` : 'atau klik buat pilih file'}</Text>
              </div>
            </Group>
          </Dropzone>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 5 }}>
          <Accordion variant="separated" radius="lg">
            <Accordion.Item value="garmin">
              <Accordion.Control>Cara export dari Garmin Connect</Accordion.Control>
              <Accordion.Panel><Text size="sm">Buka connect.garmin.com di browser → Activities → All Activities. Scroll sampai aktivitas yang mau di-export kelihatan semua (yang di-export cuma yang sudah ter-load), lalu klik <b>Export CSV</b> di kanan atas.</Text></Accordion.Panel>
            </Accordion.Item>
            <Accordion.Item value="strava">
              <Accordion.Control>Cara export dari Strava</Accordion.Control>
              <Accordion.Panel><Text size="sm">Di strava.com: Settings → My Account → Download or Delete Your Account → <b>Request your archive</b>. Link ZIP dikirim lewat email (bisa beberapa jam). Ekstrak, lalu upload file <b>activities.csv</b>.</Text></Accordion.Panel>
            </Accordion.Item>
            <Accordion.Item value="other">
              <Accordion.Control>Aplikasi lain / tanpa jam</Accordion.Control>
              <Accordion.Panel><Text size="sm">CSV dari Coros, Suunto, Polar, atau spreadsheet sendiri bisa di-upload, nanti tinggal cocokkan kolomnya. Kalau nggak ada file, catat manual lewat tombol <b>Catat</b>.</Text></Accordion.Panel>
            </Accordion.Item>
          </Accordion>
        </Grid.Col>
      </Grid>

      {file?.format === 'generic' && map && <Mapping header={file.csv.header} map={map} setMap={setMap} />}

      {file && (
        <Paper p="lg">
          <Group justify="space-between" mb="md">
            <Group>
              <DatePickerInput placeholder="Semua tanggal" label="Hanya sejak" value={since} onChange={setSince} clearable valueFormat="D MMM YYYY" w={180} />
              <Switch label="Tampilkan tipe Lainnya (mancing, tenis, dll.)" checked={showOther} onChange={(e) => setShowOther(e.currentTarget.checked)} mt={22} />
            </Group>
            <Button onClick={doImport} loading={busy} disabled={!chosen.length} mt={22}>Import {chosen.length} aktivitas</Button>
          </Group>
          <ScrollArea h={rows.length > 8 ? 460 : undefined}>
            <Table verticalSpacing="xs" striped highlightOnHover miw={760}>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th w={40}><Checkbox checked={allOn} indeterminate={!allOn && chosen.length > 0} onChange={() => rows.forEach((r) => setRow(r.ext_key, { include: !allOn }))} aria-label="Pilih semua" /></Table.Th>
                  <Table.Th>Tanggal</Table.Th><Table.Th>Judul</Table.Th><Table.Th>Jenis</Table.Th>
                  <Table.Th ta="right">Jarak</Table.Th><Table.Th ta="right">Naik</Table.Th><Table.Th ta="right">Durasi</Table.Th><Table.Th ta="right">Gerak</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {rows.map((r) => (
                  <Table.Tr key={r.ext_key} opacity={r.include ? 1 : 0.5}>
                    <Table.Td><Checkbox checked={r.include} onChange={(e) => setRow(r.ext_key, { include: e.currentTarget.checked })} aria-label="Pilih" /></Table.Td>
                    <Table.Td style={{ whiteSpace: 'nowrap' }}>{dateShort(r.date)} <Text span c="dimmed" size="xs">{r.start_time}</Text></Table.Td>
                    <Table.Td><Text size="sm" truncate maw={220}>{r.title}</Text>{r.rawType && <Text size="xs" c="dimmed">{r.rawType}</Text>}</Table.Td>
                    <Table.Td>
                      <Select size="xs" w={130} data={TYPE_OPTIONS} value={r.type} allowDeselect={false}
                        onChange={(v) => setRow(r.ext_key, { type: v, include: true })} renderOption={({ option }) => <TypeBadge type={option.value} />} />
                    </Table.Td>
                    <Table.Td ta="right" style={{ whiteSpace: 'nowrap' }}>{r.distance_km ? `${km(r.distance_km)} km` : '–'}</Table.Td>
                    <Table.Td ta="right" style={{ whiteSpace: 'nowrap' }}>{r.elevation_m ? `+${int(r.elevation_m)} m` : '–'}</Table.Td>
                    <Table.Td ta="right">{dur(r.duration_s, { short: true })}</Table.Td>
                    <Table.Td ta="right">{r.moving_s ? dur(r.moving_s, { short: true }) : '–'}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </ScrollArea>
          {!rows.length && <Text c="dimmed" ta="center" py="lg">{file.format === 'generic' && !map?.date ? 'Pilih kolom tanggal dulu.' : 'Nggak ada baris yang cocok dengan filter.'}</Text>}
          <Group gap={6} mt="sm">
            <Badge variant="light" color="gray">{parsed.length} baris terbaca</Badge>
            <Badge variant="light" color="jungle">{chosen.length} dipilih</Badge>
          </Group>
        </Paper>
      )}
    </Stack>
  );
}
