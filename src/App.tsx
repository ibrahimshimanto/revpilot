import { Navigate, Route, Routes } from 'react-router-dom';
import { StoreProvider, useStore } from './data/store';
import { Shell } from './components/Shell';
import { SignIn } from './pages/SignIn';
import { Home } from './pages/Home';
import { OwnerHome } from './pages/OwnerHome';
import { Projects } from './pages/Projects';
import { ProjectPage } from './pages/ProjectPage';
import { Settings } from './pages/Settings';
import { NotBuilt, NotFound } from './pages/Other';
import { AiProvider } from './data/ai';

function Pages() {
  const { me } = useStore();
  const portfolio = me.role === 'Owner' || me.role === 'Admin';
  return (
    <Shell>
      <Routes>
        <Route path="/" element={portfolio ? <OwnerHome /> : <Home />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/projects/:id" element={<ProjectPage key={me.id} />} />
        <Route path="/resources" element={<NotBuilt name="Resources" />} />
        <Route path="/financials" element={me.amounts === 'hidden' ? <Navigate to="/" replace /> : <NotBuilt name="Financials" />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Shell>
  );
}

export const App = () => <StoreProvider fallback={s => <SignIn {...s} />}><AiProvider><Pages /></AiProvider></StoreProvider>;
