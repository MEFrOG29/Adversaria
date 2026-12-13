<script lang="ts">
  import Modal from './Modal.svelte';
  import { closeModal } from '#lib/stores/ui.store.ts';

  interface Props {
    open: boolean;
    graphTitle: string;
    onConfirm: () => void;
  }

  let { open, graphTitle, onConfirm }: Props = $props();

  function handleConfirm() {
    onConfirm();
    closeModal();
  }
</script>

<Modal {open} onClose={closeModal}>
  <h2 class="confirm-title">
    Вы действительно хотите удалить граф «{graphTitle}»?
  </h2>
  <p class="confirm-subtitle">Отменить данное действие будет невозможно</p>

  <div class="actions">
    <button type="button" class="danger-outline-btn" onclick={handleConfirm}>
      Удалить
    </button>
    <button type="button" class="solid-btn" onclick={closeModal}>Отмена</button>
  </div>
</Modal>

<style>
  .confirm-title {
    margin: 0 0 8px;
    font-size: 20px;
    line-height: 1.3;
    font-weight: 700;
  }

  .confirm-subtitle {
    margin: 0 0 24px;
    font-size: 15px;
    color: var(--text-muted);
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
  }

  .danger-outline-btn,
  .solid-btn {
    height: 42px;
    padding: 0 22px;
    border-radius: 10px;
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
  }

  .danger-outline-btn {
    border: 1px solid #d32f2f;
    background: transparent;
    color: #d32f2f;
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