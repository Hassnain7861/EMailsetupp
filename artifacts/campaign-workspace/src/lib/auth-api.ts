import { apiUrl } from "@/lib/api-base";

function humanizeApiFailure(text: string, status: number): string {
  const t = text.trim();
  if (t.startsWith("<!DOCTYPE") || t.includes("Cannot POST /api")) {
    return (
      "Could not reach the API (got HTML instead of JSON). Start api-server with PORT matching " +
      "VITE_API_PORT (default 3000). Static hosting (e.g. serve) needs VITE_API_ORIGIN or VITE_API_URL at build time."
    );
  }
  return t.slice(0, 500) || `Request failed (${status})`;
}

export type AuthMeResponse = {
  user: {
    id: number;
    email: string;
    role: "platform_admin" | "tenant_owner";
    tenantId: number | null;
    fullName: string | null;
    status: string;
  };
  tenant: {
    id: number;
    name: string;
    publicBaseUrl: string;
  } | null;
};

export async function fetchAuthMe(): Promise<AuthMeResponse | null> {
  let r: Response;
  try {
    r = await fetch(apiUrl("/api/auth/me"), {
      credentials: "include",
      cache: "no-store",
    });
  } catch (e) {
    if (e instanceof TypeError) {
      throw new Error(fetchUnreachableHint);
    }
    throw e;
  }
  if (r.status === 401) return null;
  if (!r.ok) throw new Error(humanizeApiFailure(await r.text(), r.status));
  return r.json();
}

const fetchUnreachableHint =
  "Cannot reach the API. From the bulk-mailer folder run: pnpm dev (requires DATABASE_URL). Or start api-server yourself on the same port as VITE_API_PORT (default 3000).";

export async function postLogin(email: string, password: string): Promise<void> {
  let r: Response;
  try {
    r = await fetch(apiUrl("/api/auth/login"), {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
  } catch (e) {
    if (e instanceof TypeError) {
      throw new Error(fetchUnreachableHint);
    }
    throw e;
  }
  if (!r.ok) {
    const text = await r.text();
    let message = "Login failed";
    try {
      const j = JSON.parse(text) as { error?: string };
      if (typeof j.error === "string" && j.error.length > 0) message = j.error;
    } catch {
      message = humanizeApiFailure(text, r.status);
    }
    throw new Error(message);
  }
}

export async function postLogout(): Promise<void> {
  await fetch(apiUrl("/api/auth/logout"), {
    method: "POST",
    credentials: "include",
    cache: "no-store",
  });
}

export async function postSignup(body: {
  email: string;
  password: string;
  fullName: string;
  companyName: string;
}): Promise<void> {
  const r = await fetch(apiUrl("/api/auth/signup"), {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error || "Signup failed");
  }
}

export async function getActivate(token: string): Promise<{ message: string }> {
  const r = await fetch(
    `${apiUrl("/api/auth/activate")}?token=${encodeURIComponent(token)}`,
    { credentials: "include" },
  );
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j as { error?: string }).error || "Activation failed");
  return j;
}
