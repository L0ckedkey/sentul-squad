import { createContext, useCallback, useContext, useState } from 'react';
import { NavLink, Route, Routes, Link, Navigate } from 'react-router-dom';
import {
  ActionIcon, Box, Button, Center, Container, Group, Loader, Menu, Text, useMantineColorScheme, useComputedColorScheme,
} from '@mantine/core';
import { IconLogout, IconMoon, IconPlus, IconSun, IconUser } from '@tabler/icons-react';
import { useAuth } from './auth.jsx';
import { UserAvatar } from './components/bits.jsx';
import ActivityModal from './components/ActivityModal.jsx';
import LoginPage from './pages/LoginPage.jsx';
import CalendarPage from './pages/CalendarPage.jsx';
import LeaderboardPage from './pages/LeaderboardPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import ImportPage from './pages/ImportPage.jsx';

const ActCtx = createContext(null);
export const useActivityEditor = () => useContext(ActCtx);

function Logo() {
  return (
    <Group gap={8} component={Link} to="/" style={{ textDecoration: 'none', color: 'inherit' }} wrap="nowrap">
      <svg width="30" height="30" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#9be15d" /><path d="M6 50 24 22l9 13 7-9 18 24z" fill="#14361f" /></svg>
      <Text className="num" fw={800} fz={22} lh={1}>SENTUL SQUAD</Text>
    </Group>
  );
}

export default function App() {
  const { user, ready, signOut, refresh } = useAuth();
  const { setColorScheme } = useMantineColorScheme();
  const scheme = useComputedColorScheme('light');
  const [modal, setModal] = useState({ opened: false, initial: null });
  const open = useCallback((initial = null) => setModal({ opened: true, initial }), []);

  if (!ready) return <Center h="100vh"><Loader color="jungle" /></Center>;
  if (!user) return <LoginPage />;

  const nav = [
    ['/', 'Kalender'],
    ['/skor', 'Papan skor'],
    ['/import', 'Import'],
    [`/u/${encodeURIComponent(user.username)}`, 'Profil'],
  ];

  return (
    <ActCtx.Provider value={{ open }}>
      <Box component="header" className="topbar" pos="sticky" top={0} style={{ zIndex: 100 }}>
        <Container size="xl" py={10}>
          <Group justify="space-between" wrap="nowrap">
            <Logo />
            <Group gap={4} visibleFrom="md">
              {nav.map(([to, label]) => <NavLink key={to} to={to} end className={({ isActive }) => 'navlink' + (isActive ? ' active' : '')}>{label}</NavLink>)}
            </Group>
            <Group gap="xs" wrap="nowrap">
              <Button leftSection={<IconPlus size={16} />} color="lime" c="dark" onClick={() => open()} visibleFrom="xs">Catat</Button>
              <ActionIcon size="lg" color="lime" c="dark" variant="filled" onClick={() => open()} hiddenFrom="xs" aria-label="Catat aktivitas"><IconPlus size={18} /></ActionIcon>
              <ActionIcon size="lg" variant="subtle" color="gray.0" aria-label="Ganti tema" onClick={() => setColorScheme(scheme === 'dark' ? 'light' : 'dark')}>
                {scheme === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />}
              </ActionIcon>
              <Menu position="bottom-end" withArrow>
                <Menu.Target>
                  <ActionIcon size={36} radius="xl" variant="transparent" aria-label="Menu akun"><UserAvatar user={user} size={34} /></ActionIcon>
                </Menu.Target>
                <Menu.Dropdown>
                  <Menu.Label>@{user.username}</Menu.Label>
                  <Menu.Item component={Link} to={`/u/${encodeURIComponent(user.username)}`} leftSection={<IconUser size={14} />}>Profil & pengaturan</Menu.Item>
                  <Menu.Item color="red" leftSection={<IconLogout size={14} />} onClick={signOut}>Keluar</Menu.Item>
                </Menu.Dropdown>
              </Menu>
            </Group>
          </Group>
          <Group gap={4} hiddenFrom="md" mt={8} wrap="nowrap" style={{ overflowX: 'auto' }}>
            {nav.map(([to, label]) => <NavLink key={to} to={to} end className={({ isActive }) => 'navlink' + (isActive ? ' active' : '')} style={{ flex: 'none' }}>{label}</NavLink>)}
          </Group>
        </Container>
      </Box>

      <Container size="xl" py="lg">
        <Routes>
          <Route path="/" element={<CalendarPage />} />
          <Route path="/skor" element={<LeaderboardPage />} />
          <Route path="/import" element={<ImportPage />} />
          <Route path="/u/:username" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Container>

      <ActivityModal opened={modal.opened} initial={modal.initial} onClose={() => setModal((m) => ({ ...m, opened: false }))} onSaved={refresh} />
    </ActCtx.Provider>
  );
}
