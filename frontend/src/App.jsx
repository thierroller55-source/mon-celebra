import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { LocaleProvider } from './context/LocaleContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { ServiceWorkerUpdateProvider } from './context/ServiceWorkerUpdateContext.jsx';
import ServiceWorkerUpdateNotice from './components/ServiceWorkerUpdateNotice.jsx';
import AppRouter from './router/AppRouter.jsx';

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ThemeProvider>
        <ServiceWorkerUpdateProvider>
          <ToastProvider>
            <AuthProvider>
              <LocaleProvider>
                <AppRouter />
                <ServiceWorkerUpdateNotice />
              </LocaleProvider>
            </AuthProvider>
          </ToastProvider>
        </ServiceWorkerUpdateProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

