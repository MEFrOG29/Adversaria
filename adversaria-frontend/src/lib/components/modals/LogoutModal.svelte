<script lang="ts">
  import Modal from './Modal.svelte';
  import { clearAuthenticatedUser } from '#lib/stores/auth.store.ts';
  import { closeModal } from '#lib/stores/ui.store.ts';
  import { logoutRequest } from '#lib/api/auth.api.ts';
  import { resetGraphsToInitial } from '#lib/stores/graphs.store.ts';
  import { simulationStore } from '#lib/stores/simulation.store.ts';

  interface Props {
    open: boolean;
  }

  let { open }: Props = $props();

  async function handleLogout() {
    await logoutRequest();
    clearAuthenticatedUser();
    resetGraphsToInitial();
    simulationStore.update((s) => ({ ...s, result: null, error: null }));
    closeModal();
  }
</script>

<Modal {open} onClose={closeModal}>
  <h2 class="confirm-title">Вы действительно хотите выйти?</h2>
  <div class="actions">
    <button type="button" class="outline-btn" onclick={closeModal}>Отмена</button>
    <button type="button" class="solid-btn" onclick={handleLogout}>Выйти</button>
  </div>
</Modal>

<style>
  .confirm-title {
    margin: 0 0 24px;
    font-size: 20px;
    font-weight: 700;
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
  }

  .outline-btn,
  .solid-btn {
    height: 42px;
    padding: 0 22px;
    border-radius: 10px;
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
  }

  .outline-btn {
    border: 1px solid var(--accent-primary);
    background: transparent;
    color: var(--accent-primary);
  }

  .solid-btn {
    border: none;
    background: var(--accent-primary);
    color: var(--accent-contrast);
  }

  .solid-btn:hover {
    background: var(--accent-hover);
  }
</style>