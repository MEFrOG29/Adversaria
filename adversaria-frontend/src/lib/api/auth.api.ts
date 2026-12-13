export interface BackendUserProfile {
  id: number;
  login: string;
  email: string;
}

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    if (Array.isArray(data?.message)) return data.message.join(", ");
    if (typeof data?.message === "string") return data.message;
  } catch {
    // ignore
  }
  return fallback;
}

export async function loginRequest(
  identifier: string,
  password: string,
): Promise<BackendUserProfile> {
  const res = await fetch("/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ identifier, password }),
  });

  if (!res.ok) {
    throw new Error(await parseError(res, "Неверный логин или пароль"));
  }

  return await fetchCurrentUserRequest();
}

export async function registerRequest(
  login: string,
  email: string,
  password: string,
): Promise<BackendUserProfile> {
  const regRes = await fetch("/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ login, email, password }),
  });

  if (!regRes.ok) {
    throw new Error(await parseError(regRes, "Ошибка регистрации"));
  }

  return await loginRequest(login, password);
}

export async function fetchCurrentUserRequest(): Promise<BackendUserProfile> {
  const res = await fetch("/auth/me", {
    method: "GET",
    credentials: "include",
  });

  if (!res.ok) {
    throw new Error("Сессия не активна");
  }

  return (await res.json()) as BackendUserProfile;
}

export async function logoutRequest(): Promise<void> {
  await fetch("/auth/logout", {
    method: "POST",
    credentials: "include",
  });
}
