import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { endorseApi } from '../api/endorse';
import { ApiError } from '../api/http';
import { auth } from '../auth';
import ApiErrorAlert from '../components/ApiErrorAlert';

export default function LoginView() {
  const navigate = useNavigate();
  const [params] = useSearchParams();

  // Valores de demo (solo desarrollo). En producción se ingresan las credenciales asignadas.
  const [clientId, setClientId] = useState(import.meta.env.DEV ? 'evolution-frontend' : '');
  const [clientSecret, setClientSecret] = useState(import.meta.env.DEV ? 'evolution-frontend-secret' : '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  async function login(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { data } = await endorseApi.token(clientId, clientSecret);
      auth.set({
        token: data.accessToken,
        clientId,
        scopes: data.scope.split(' ').filter(Boolean),
        expiresAt: Date.now() + data.expiresIn * 1000,
      });
      navigate(params.get('redirect') || '/endosos', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN', String(err)));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card login">
      <div className="card-header">
        <h2>Acceso de cliente</h2>
      </div>
      <form className="card-body stack" onSubmit={login}>
        <p className="lead" style={{ margin: 0 }}>
          Obtiene un JWT (client credentials) válido para ambos servicios: traductor de endosos y rutas óptimas.
        </p>
        <div>
          <label htmlFor="cid">Client ID</label>
          <input id="cid" value={clientId} onChange={(e) => setClientId(e.target.value)} autoComplete="username" required />
        </div>
        <div>
          <label htmlFor="secret">Client secret</label>
          <input
            id="secret"
            type="password"
            value={clientSecret}
            onChange={(e) => setClientSecret(e.target.value)}
            autoComplete="current-password"
            required
          />
        </div>
        {error && <ApiErrorAlert error={error} />}
        <button type="submit" disabled={loading} style={{ width: '100%' }}>
          {loading ? 'Validando…' : 'Obtener token'}
        </button>
      </form>
    </div>
  );
}
