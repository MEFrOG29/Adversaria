import { writable } from "svelte/store";

export type ActiveModal =
  | null
  | { type: "login"; promptBeforeResult?: boolean }
  | { type: "register" }
  | { type: "logout" }
  | { type: "delete-graph"; graphId: string; graphTitle: string };

export const activeModal = writable<ActiveModal>(null);

export function openLoginModal(options?: {
  promptBeforeResult?: boolean;
}): void {
  activeModal.set({
    type: "login",
    promptBeforeResult: options?.promptBeforeResult ?? false,
  });
}

export function openRegisterModal(): void {
  activeModal.set({ type: "register" });
}

export function openLogoutModal(): void {
  activeModal.set({ type: "logout" });
}

export function openDeleteGraphModal(
  graphId: string,
  graphTitle: string,
): void {
  activeModal.set({ type: "delete-graph", graphId, graphTitle });
}

export function closeModal(): void {
  activeModal.set(null);
}
