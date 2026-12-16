import { BrowserRouter, HashRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/Layout';
import { AuthProvider, useAuth } from './lib/auth';
import { DEMO } from './lib/config';
import { RealtimeProvider } from './lib/realtime';
import { SiteProvider } from './lib/site';
import Dashboard from './pages/Dashboard';
import Entries from './pages/Entries';
import Login from './pages/Login';

// The single-file demo build runs without server routing, so it uses hash URLs.
const Router = DEMO ? HashRouter : BrowserRouter;

function RequireAuth() {
  const { auth } = useAuth();
  const location = useLocation();
  if (!auth) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return (
    <SiteProvider>
      <RealtimeProvider>
        <Layout>
          <Outlet />
        </Layout>
      </RealtimeProvider>
    </SiteProvider>
  );
}

function PublicOnly() {
  const { auth } = useAuth();
  return auth ? <Navigate to="/" replace /> : <Outlet />;
}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route element={<PublicOnly />}>
            <Route path="/login" element={<Login />} />
          </Route>
          <Route element={<RequireAuth />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/entries" element={<Entries />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}
