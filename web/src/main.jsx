import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { MantineProvider, createTheme } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { DatesProvider } from '@mantine/dates';
import 'dayjs/locale/id';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import '@mantine/notifications/styles.css';
import '@mantine/dropzone/styles.css';
import '@mantine/charts/styles.css';
import './app.css';
import App from './App.jsx';
import { AuthProvider } from './auth.jsx';

// "Feel the jungle": deep forest green, with a lime flash like race-bib ink
const jungle = ['#eef7ee', '#dcebdc', '#b5d6b6', '#8bc08d', '#68ad6b', '#52a055', '#459a49', '#36863a', '#2c7731', '#1d6726'];
const lime = ['#f4fce9', '#e8f6d6', '#d0ecaf', '#b6e284', '#9fd95f', '#91d347', '#89d03a', '#75b72b', '#67a222', '#568c14'];

const theme = createTheme({
  primaryColor: 'jungle',
  primaryShade: { light: 8, dark: 5 },
  colors: { jungle, lime },
  fontFamily: 'Inter, system-ui, sans-serif',
  headings: { fontFamily: '"Barlow Condensed", Inter, sans-serif', fontWeight: '700' },
  defaultRadius: 'md',
  cursorType: 'pointer',
  components: {
    Button: { defaultProps: { fw: 600 } },
    Paper: { defaultProps: { withBorder: true, radius: 'lg' } },
  },
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <MantineProvider theme={theme} defaultColorScheme="auto">
      <DatesProvider settings={{ locale: 'id', firstDayOfWeek: 1 }}>
        <Notifications position="top-center" />
        <BrowserRouter>
          <AuthProvider>
            <App />
          </AuthProvider>
        </BrowserRouter>
      </DatesProvider>
    </MantineProvider>
  </React.StrictMode>,
);
