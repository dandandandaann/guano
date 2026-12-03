import { HashRouter, Routes, Route } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import { CssBaseline } from '@mui/material';
import { theme } from './theme';
import { Layout } from './layout';
import { HomePage, NotFoundPage } from './pages';
import { AbismoCalculator } from '@/calculators/abismo';
import { AbismoV2Calculator } from '@/calculators/abismo-v2';

export function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<HomePage />} />
            <Route
              path="/calculadora-de-abismo"
              element={<AbismoCalculator />}
            />
            <Route
              path="/calculadora-de-abismo-v2"
              element={<AbismoV2Calculator />}
            />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </HashRouter>
    </ThemeProvider>
  );
}
