export const unexpectedError = "Something went wrong. Try again.";

function validationError(issues: Array<unknown>): string {
  const [firstIssue] = issues;
  const message =
    firstIssue && typeof firstIssue === "object" && "msg" in firstIssue ? firstIssue.msg : undefined;

  return String(message ?? "Invalid input");
}

async function responseError(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  const detail = body && typeof body === "object" && "detail" in body ? body.detail : undefined;

  if (typeof detail === "string") {
    return detail;
  }

  if (Array.isArray(detail)) {
    return validationError(detail);
  }

  return `Request failed (${response.status})`;
}

export async function request(path: string, options?: RequestInit): Promise<unknown> {
  const response = await fetch("/api" + path, {
    ...options,
    headers: options?.body ? { "Content-Type": "application/json" } : undefined,
  });

  if (!response.ok) {
    throw new Error(await responseError(response));
  }

  return response.status === 204 ? undefined : response.json();
}

export async function api<TResponse>(path: string, options?: RequestInit): Promise<TResponse> {
  const payload = await request(path, options);

  return payload as TResponse;
}
