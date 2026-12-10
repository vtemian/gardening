type FeedbackProps = { error?: string; isLoading?: boolean };

export function Feedback({ error, isLoading }: FeedbackProps): React.JSX.Element | null {
  if (error) {
    return (
      <p className="feedback error" role="alert">
        {error}
      </p>
    );
  }

  return isLoading ? <output className="feedback">Loading…</output> : null;
}
