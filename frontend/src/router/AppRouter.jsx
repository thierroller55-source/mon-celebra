import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, Outlet, useParams } from 'react-router-dom';

import PublicLayout from '../layouts/PublicLayout.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import AdminLayout from '../layouts/AdminLayout.jsx';
import ClientRoute from './ClientRoute.jsx';
import AdminRoute from './AdminRoute.jsx';
import { isLocale } from '../i18n/config.js';

import Home from '../pages/Home.jsx';
import Login from '../pages/auth/Login.jsx';
import Register from '../pages/auth/Register.jsx';
import Signup from '../pages/auth/Signup.jsx';
import ForgotPassword from '../pages/auth/ForgotPassword.jsx';
import ResetPassword from '../pages/auth/ResetPassword.jsx';
import VerifyEmail from '../pages/auth/VerifyEmail.jsx';
import VerifyEmailPending from '../pages/auth/VerifyEmailPending.jsx';
import Dashboard from '../pages/dashboard/Dashboard.jsx';
import EventManage from '../pages/dashboard/EventManage.jsx';
import EventEdit from '../pages/dashboard/EventEdit.jsx';
import EventPreview from '../pages/dashboard/EventPreview.jsx';
import CreateEvent from '../pages/create/CreateEvent.jsx';
import ChooseCategory from '../pages/create/ChooseCategory.jsx';
import Graduation from '../pages/create/Graduation.jsx';
import Fiancailles from '../pages/create/Fiancailles.jsx';
import Soiree from '../pages/create/Soiree.jsx';
import BabyShower from '../pages/create/BabyShower.jsx';
import Inauguration from '../pages/create/Inauguration.jsx';
import EvenementProfessionnel from '../pages/create/EvenementProfessionnel.jsx';
import Commemoration from '../pages/create/Commemoration.jsx';
import Autres from '../pages/create/Autres.jsx';
import EventPublic from '../pages/public/EventPublic.jsx';
import AlbumPublic from '../pages/public/AlbumPublic.jsx';
import Albums from '../pages/dashboard/Albums.jsx';
import AlbumManage from '../pages/dashboard/AlbumManage.jsx';
import NotFound from '../pages/public/NotFound.jsx';
import Tarifs from '../pages/public/Tarifs.jsx';
import TemplateDetail from '../pages/public/TemplateDetail.jsx';
import AdminHome from '../pages/admin/AdminHome.jsx';
import AdminUsers from '../pages/admin/AdminUsers.jsx';
import AdminEvents from '../pages/admin/AdminEvents.jsx';
import AdminAlbums from '../pages/admin/AdminAlbums.jsx';
import AdminReports from '../pages/admin/AdminReports.jsx';
import AdminCategories from '../pages/admin/AdminCategories.jsx';
import AdminTemplates from '../pages/admin/AdminTemplates.jsx';
import AdminPlans from '../pages/admin/AdminPlans.jsx';
import MonCompte from '../pages/dashboard/MonCompte.jsx';
import Trash from '../pages/dashboard/Trash.jsx';
import SharedMusicImport from '../pages/dashboard/SharedMusicImport.jsx';

const DesignSystemPage = lazy(() => import('../pages/dev/DesignSystemPage.jsx'));

/** Garde de locale : n'accepte que fr | en | wo, sinon redirige vers la racine. */
function LocaleLayout() {
  const { locale } = useParams();
  if (!isLocale(locale)) return <Navigate to="/" replace />;
  return <Outlet />;
}

/**
 * Arbre de routes partage : monte a la racine (URLs historiques deja
 * partagees, QR codes) ET sous /:locale (fr | en | wo).
 */
function renderRouteTree() {
  return (
    <>
      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="categories" element={<ChooseCategory />} />
        <Route path="modeles/:id" element={<TemplateDetail />} />
        <Route path="e/:slug" element={<EventPublic />} />
        <Route path="album/:slug" element={<AlbumPublic />} />
        <Route path="tarifs" element={<Tarifs />} />
        <Route path="connexion" element={<Login />} />
        <Route path="inscription" element={<Signup />} />
        <Route path="inscription-invite" element={<Navigate to="/inscription" replace />} />
        <Route path="mot-de-passe-oublie" element={<ForgotPassword />} />
        <Route path="reinitialiser-mot-de-passe/:token" element={<ResetPassword />} />
        <Route path="verifier-email/:token" element={<VerifyEmail />} />
        <Route path="verifier-mon-email" element={<VerifyEmailPending />} />
      </Route>

      <Route element={<ClientRoute />}>
        <Route path="dashboard" element={<DashboardLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="creer" element={<ChooseCategory />} />
          <Route path="creer/graduation" element={<Graduation />} />
          <Route path="creer/fiancailles" element={<Fiancailles />} />
          <Route path="creer/soiree" element={<Soiree />} />
          <Route path="creer/baby-shower" element={<BabyShower />} />
          <Route path="creer/inauguration" element={<Inauguration />} />
          <Route path="creer/evenement-professionnel" element={<EvenementProfessionnel />} />
          <Route path="creer/commemoration" element={<Commemoration />} />
          <Route path="creer/autres" element={<Autres />} />
          <Route path="creer/:categorySlug" element={<CreateEvent />} />
          <Route path="evenements/:id" element={<EventManage />} />
          <Route path="evenements/:id/editer" element={<EventEdit />} />
          <Route path="evenements/:id/apercu" element={<EventPreview />} />
          <Route path="albums" element={<Albums />} />
          <Route path="albums/:id" element={<AlbumManage />} />
          <Route path="compte" element={<MonCompte />} />
          <Route path="corbeille" element={<Trash />} />
          <Route path="importer-musique" element={<SharedMusicImport />} />
        </Route>
      </Route>

      <Route element={<AdminRoute />}>
        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<AdminHome />} />
          <Route path="inscription" element={<Register />} />
          <Route path="utilisateurs" element={<AdminUsers />} />
          <Route path="evenements" element={<AdminEvents />} />
          <Route path="albums" element={<AdminAlbums />} />
          <Route path="signalements" element={<AdminReports />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="templates" element={<AdminTemplates />} />
          <Route path="plans" element={<AdminPlans />} />
        </Route>
      </Route>
    </>
  );
}

export default function AppRouter() {
  return (
    <Routes>
      {renderRouteTree()}

      {import.meta.env.DEV ? (
        <Route
          path="dev/design-system"
          element={(
            <Suspense fallback={<div className="min-h-dvh bg-background" aria-busy="true" />}>
              <DesignSystemPage />
            </Suspense>
          )}
        />
      ) : null}

      <Route path=":locale" element={<LocaleLayout />}>
        {renderRouteTree()}
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
