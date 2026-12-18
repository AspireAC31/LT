import type { ApiError } from '../api/http';

export default function ApiErrorAlert({ error }: { error: ApiError }) {
  return (
    <div className="alert error" role="alert">
      <strong>
        {error.status || 'Error de red'} · {error.code}
      </strong>
      <div>{error.message}</div>
      {error.details.length > 0 && (
        <ul>
          {error.details.map((d, i) => (
            <li key={i}>
              {(d.field || d.path) && <code>{d.field ?? d.path}</code>} {d.message}
              {d.target && (
                <small>
                  {' '}→ <code>{d.target}</code>
                </small>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
