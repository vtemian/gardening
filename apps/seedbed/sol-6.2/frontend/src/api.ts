export const fallbackErrorMessage = "Something went wrong. Try again.";

async function request(path: string, options?: RequestInit) {
  const response = await fetch("/api" + path, {
    ...options,
    headers: options?.body ? { "Content-Type": "application/json" } : undefined,
  });

  if (response.ok) {
    return response;
  }

  throw await readResponseError(response);
}

async function readResponseError(response: Response) {
  const body: { detail?: unknown } | null = await response.json().catch(() => null);
  const detail = body?.detail;

  if (typeof detail === "string") {
    return new Error(detail);
  }

  if (Array.isArray(detail)) {
    return new Error(detail[0]?.msg ?? "Invalid input");
  }

  return new Error(`Request failed (${response.status})`);
}

export async function api<Result>(path: string, options?: RequestInit): Promise<Result | undefined> {
  const response = await request(path, options);

  return response.status === 204 ? undefined : response.json();
}

export async function completeRequest(path: string, options: RequestInit) {
  const response = await request(path, options);

  if (response.status !== 204) {
    await response.json();
  }
}
