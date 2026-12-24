import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { LocaleProvider } from './context/LocaleContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { ServiceWorkerUpdateProvider } from './context/ServiceWorkerUpdateContext.jsx';
import { InstallPromptProvider } from './context/InstallPromptContext.jsx';
import { ShareSiteProvider } from './context/ShareSiteContext.jsx';
import ServiceWorkerUpdateNotice from './components/ServiceWorkerUpdateNotice.jsx';
import InstallPromptNotice from './components/InstallPromptNotice.jsx';
import ShareSiteButton from './components/dashboard/ShareSiteButton.jsx';
import AppRouter from './router/AppRouter.jsx';

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ThemeProvider>
        <ServiceWorkerUpdateProvider>
          <InstallPromptProvider>
            <ToastProvider>
              <AuthProvider>
                <LocaleProvider>
                  <ShareSiteProvider>
                    <AppRouter />
                    <ServiceWorkerUpdateNotice />
                    <InstallPromptNotice />
                    <ShareSiteButton />
                  </ShareSiteProvider>
                </LocaleProvider>
              </AuthProvider>
            </ToastProvider>
          </InstallPromptProvider>
        </ServiceWorkerUpdateProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

