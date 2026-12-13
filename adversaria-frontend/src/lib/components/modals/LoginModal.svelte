<script lang="ts">
  import Modal from './Modal.svelte';
  import { setAuthenticatedUser } from '#lib/stores/auth.store.ts';
  import { closeModal, openRegisterModal } from '#lib/stores/ui.store.ts';
  import { loginRequest } from '#lib/api/auth.api.ts';
  import { syncGraphsFromBackend } from '#lib/stores/graphs.store.ts';
  import { simulationStore } from '#lib/stores/simulation.store.ts';

  interface Props {
    open: boolean;
    promptBeforeResult?: boolean;
    onSuccess?: () => void;
  }

  let { open, promptBeforeResult = false, onSuccess }: Props = $props();

  let login = $state('');
  let password = $state('');
  let errorMessage = $state('');

  function resetForm() {
    login = '';
    password = '';
    errorMessage = '';
  }

  function handleClose() {
    resetForm();
    closeModal();
  }

  function handleSwitchToRegister(event: MouseEvent) {
    event.preventDefault();
    resetForm();
    openRegisterModal();
  }

  let isSubmitting = $state(false);

   async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (!login.trim() || !password.trim()) {
      errorMessage = 'Введите логин и пароль';
      return;
    }

    isSubmitting = true;
    errorMessage = '';
    try {
      const profile = await loginRequest(login.trim(), password);
      setAuthenticatedUser({ id: profile.id, login: profile.login, email: profile.email });
      simulationStore.update((s) => ({ ...s, result: null, error: null }));
      await syncGraphsFromBackend();
      const callback = onSuccess;
      resetForm();
      closeModal();
      callback?.();
    } catch (err) {
      errorMessage = err instanceof Error ? err.message : 'Ошибка входа';
    } finally {
      isSubmitting = false;
    }
  }
</script>

<Modal {open} onClose={handleClose}>
  <h2 class="modal-title">
    {#if promptBeforeResult}
      Войдите,<br />чтобы продолжить
    {:else}
      Вход
    {/if}
  </h2>

  <p class="modal-subtitle">
    Нет аккаунта?
    <a href="#register" class="modal-link" onclick={handleSwitchToRegister}>
      Зарегистрируйтесь
    </a>
  </p>

  <form class="auth-form" onsubmit={handleSubmit}>
    <label class="field">
      <span class="field-label">Логин</span>
      <input
        type="text"
        class="field-input"
        bind:value={login}
        autocomplete="username"
      />
    </label>

    <label class="field">
      <span class="field-label">Пароль</span>
      <input
        type="password"
        class="field-input"
        bind:value={password}
        autocomplete="current-password"
      />
    </label>

    {#if errorMessage}
      <p class="error-text">{errorMessage}</p>
    {/if}

    <button type="submit" class="primary-btn">Войти</button>

    {#if promptBeforeResult}
      <a
        href="#forgot-password"
        class="forgot-link"
        onclick={(e) => {
          e.preventDefault();
          errorMessage = 'Восстановление пароля будет подключено на бэкенде';
        }}
      >
        Забыли пароль?
      </a>
    {/if}
  </form>
</Modal>

<style>
  .modal-title {
    margin: 0 0 8px;
    font-size: 28px;
    line-height: 1.15;
    font-weight: 700;
  }

  .modal-subtitle {
    margin: 0 0 22px;
    font-size: 14px;
    color: var(--text-muted);
  }

  .modal-link {
    color: var(--text-primary);
    text-decoration: underline;
  }

  .auth-form {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .field-label {
    font-size: 14px;
    font-weight: 500;
  }

  .field-input {
    height: 44px;
    padding: 0 12px;
    border-radius: 10px;
    border: 1px solid var(--border-color);
    background: var(--bg-surface);
    color: var(--text-primary);
    font-size: 15px;
    outline: none;
  }

  .field-input:focus {
    border-color: var(--accent-primary);
  }

  .error-text {
    margin: 0;
    font-size: 13px;
    color: #c62828;
  }

  .primary-btn {
    margin-top: 6px;
    height: 46px;
    border: none;
    border-radius: 10px;
    background: var(--accent-primary);
    color: var(--accent-contrast);
    font-size: 16px;
    font-weight: 600;
    cursor: pointer;
  }

  .primary-btn:hover {
    background: var(--accent-hover);
  }

  .forgot-link {
    text-align: center;
    font-size: 14px;
    color: var(--text-primary);
    text-decoration: underline;
  }
</style>