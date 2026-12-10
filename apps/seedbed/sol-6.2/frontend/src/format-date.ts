const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function formatDate(date: string): string {
  const timestamp = new Date(date);

  return dateFormat.format(timestamp);
}
