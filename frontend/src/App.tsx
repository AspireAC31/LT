import type { ReactNode } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router';
import { auth, useSession } from './auth';
import EndorseView from './views/EndorseView';
import LoginView from './views/LoginView';
import RoutesView from './views/RoutesView';

/** Protege rutas: si no hay sesión (o expiró / hubo 401) redirige al login. */
function RequireAuth({ children }: { children: ReactNode }) {
  const session = useSession();
  const location = useLocation();
  if (!session || session.expiresAt <= Date.now()) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }
  return children;
}

export default function App() {
  const session = useSession();

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">E</span>
          <div>
            <strong>Evolution</strong>
            <small>Consola técnica</small>
          </div>
        </div>
        {session && (
          <nav>
            <NavLink to="/endosos">Traductor de endosos</NavLink>
            <NavLink to="/rutas">Rutas óptimas de grúas</NavLink>
          </nav>
        )}
        {session && (
          <div className="session">
            <span className="pill">{session.clientId}</span>
            <button className="ghost" onClick={() => auth.clear()}>
              Salir
            </button>
          </div>
        )}
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Navigate to="/endosos" replace />} />
          <Route path="/login" element={<LoginView />} />
          <Route path="/endosos" element={<RequireAuth><EndorseView /></RequireAuth>} />
          <Route path="/rutas" element={<RequireAuth><RoutesView /></RequireAuth>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}
