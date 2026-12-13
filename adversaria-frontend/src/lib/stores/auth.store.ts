import { writable } from "svelte/store";

export interface UserProfile {
  id?: number;
  login: string;
  email?: string;
}

export interface AuthState {
  isAuthenticated: boolean;
  user: UserProfile | null;
}

const STORAGE_KEY = "adversaria_auth_user";

function loadInitialUser(): UserProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

const initialUser = loadInitialUser();

export const authStore = writable<AuthState>({
  isAuthenticated: Boolean(initialUser),
  user: initialUser,
});

export function setAuthenticatedUser(user: UserProfile): void {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  }
  authStore.set({ isAuthenticated: true, user });
}

export function clearAuthenticatedUser(): void {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  authStore.set({ isAuthenticated: false, user: null });
}
