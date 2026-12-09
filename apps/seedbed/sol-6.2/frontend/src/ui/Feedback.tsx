export function Feedback({ error, loading }: { error?: string; loading?: boolean }) {
  if (error) {
    return (
      <p className="feedback error" role="alert">
        {error}
      </p>
    );
  }

  return loading ? <output className="feedback">Loading…</output> : null;
}
