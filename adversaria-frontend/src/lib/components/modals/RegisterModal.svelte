<script lang="ts">
  import Modal from './Modal.svelte';
  import { setAuthenticatedUser } from '#lib/stores/auth.store.ts';
  import { closeModal, openLoginModal } from '#lib/stores/ui.store.ts';
  import { registerRequest } from '#lib/api/auth.api.ts';
  import { syncGraphsFromBackend } from '#lib/stores/graphs.store.ts';
  import { simulationStore } from '#lib/stores/simulation.store.ts';

  interface Props {
    open: boolean;
  }

  let { open }: Props = $props();

  let login = $state('');
  let email = $state('');
  let password = $state('');
  let repeatPassword = $state('');
  let errorMessage = $state('');

  function resetForm() {
    login = '';
    email = '';
    password = '';
    repeatPassword = '';
    errorMessage = '';
  }

  function handleClose() {
    resetForm();
    closeModal();
  }

  function handleSwitchToLogin(event: MouseEvent) {
    event.preventDefault();
    resetForm();
    openLoginModal();
  }

  let isSubmitting = $state(false);

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (!login.trim() || !email.trim() || !password) {
      errorMessage = 'Заполните все обязательные поля';
      return;
    }
    if (password !== repeatPassword) {
      errorMessage = 'Пароли не совпадают';
      return;
    }

    isSubmitting = true;
    errorMessage = '';
    try {
      const profile = await registerRequest(login.trim(), email.trim(), password);
      setAuthenticatedUser({ id: profile.id, login: profile.login, email: profile.email });
      simulationStore.update((s) => ({ ...s, result: null, error: null }));
      await syncGraphsFromBackend();
      resetForm();
      closeModal();
    } catch (err) {
      errorMessage = err instanceof Error ? err.message : 'Ошибка регистрации';
    } finally {
      isSubmitting = false;
    }
  }
</script>

<Modal {open} onClose={handleClose}>
  <h2 class="modal-title">Регистрация</h2>
  <p class="modal-subtitle">
    Уже есть аккаунт?
    <a href="#login" class="modal-link" onclick={handleSwitchToLogin}>Войдите</a>
  </p>

  <form class="auth-form" onsubmit={handleSubmit}>
    <label class="field">
      <span class="field-label">Логин</span>
      <input type="text" class="field-input" bind:value={login} />
    </label>

    <label class="field">
      <span class="field-label">Электронная почта</span>
      <input type="email" class="field-input" bind:value={email} />
    </label>

    <label class="field">
      <span class="field-label">Пароль</span>
      <input type="password" class="field-input" bind:value={password} />
    </label>

    <label class="field">
      <span class="field-label">Повторите пароль</span>
      <input type="password" class="field-input" bind:value={repeatPassword} />
    </label>

    {#if errorMessage}
      <p class="error-text">{errorMessage}</p>
    {/if}

    <button type="submit" class="primary-btn">Зарегистрироваться</button>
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
    margin: 0 0 20px;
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
    gap: 14px;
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
    height: 42px;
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
</style>