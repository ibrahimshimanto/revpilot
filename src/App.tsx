import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { StoreProvider, useStore } from './data/store';
import { AiProvider } from './data/ai';
import { canCreateProject, plansResources, seesFinancials, has } from './lib/access';
import { Shell } from './components/Shell';
import { SignIn } from './pages/SignIn';
import { Join, ResetPassword } from './pages/Account';
import { Home } from './pages/Home';
import { Projects } from './pages/Projects';
import { ProjectPage } from './pages/ProjectPage';
import { NewProject } from './pages/NewProject';
import { Financials } from './pages/Financials';
import { Resources } from './pages/Resources';
import { MyBookings } from './pages/MyBookings';
import { Settings } from './pages/Settings';
import { NoAccess, NotFound } from './pages/Other';

function Pages() {
  const { me } = useStore();
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/projects/new" element={canCreateProject(me) ? <NewProject /> : <NoAccess what="start projects" />} />
        <Route path="/projects/:id" element={<ProjectPage key={me.id} />} />
        <Route path="/resources" element={plansResources(me) || has(me, 'Project manager') ? <Resources /> : <NoAccess what="plan people" />} />
        <Route path="/my-bookings" element={<MyBookings />} />
        <Route path="/financials" element={seesFinancials(me) ? <Financials /> : <NoAccess what="see amounts" />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/join/:token" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Shell>
  );
}

function Outside() {
  const at = useLocation().pathname;
  if (at.startsWith('/join/')) return <Join />;
  if (at === '/reset') return <ResetPassword />;
  return null;
}

export function App() {
  const at = useLocation().pathname;
  // Joining and resetting a password work without being signed in.
  if (at.startsWith('/join/') || at === '/reset') return <Outside />;
  return <StoreProvider fallback={s => <SignIn {...s} />}><AiProvider><Pages /></AiProvider></StoreProvider>;
}
