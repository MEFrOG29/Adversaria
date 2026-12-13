<script lang="ts">
  import type { Snippet } from 'svelte';
  import '#lib/styles/theme.css';
  import { theme, type ThemeMode } from '#lib/stores/theme.store.ts';

  interface Props {
    left?: Snippet;
    right?: Snippet;
    children?: Snippet;
  }

  let { left, right, children }: Props = $props();

  function toggleTheme() {
    theme.update((curr: ThemeMode) => (curr === 'light' ? 'dark' : 'light'));
  }
</script>

<div class="workspace">
  <aside class="sidebar-left">
    <div class="brand-row">
      <span class="brand-title">Адверсария</span>
      <button type="button" class="theme-btn" onclick={toggleTheme}>
        {$theme === 'light' ? 'Тёмная' : 'Светлая'}
      </button>
    </div>
    {@render left?.()}
  </aside>

  <main class="canvas-area">
    {@render children?.()}
  </main>

  <aside class="sidebar-right">
    {@render right?.()}
  </aside>
</div>

<style>
  .workspace {
    display: grid;
    grid-template-columns: 260px 1fr 320px;
    height: 100dvh;
    width: 100vw;
    overflow: hidden;
    background: var(--bg-canvas);
    color: var(--text-primary);
  }

  .sidebar-left,
  .sidebar-right {
    background: var(--bg-surface);
    padding: 16px;
    height: 100%;
    min-height: 0;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  .sidebar-left {
    border-right: 1px solid var(--border-color);
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  .sidebar-right {
    border-left: 1px solid var(--border-color);
  }

  .canvas-area {
    position: relative;
    height: 100%;
    width: 100%;
    overflow: hidden;
  }

  .brand-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 16px;
  }

  .brand-title {
    font-size: 20px;
    font-weight: 700;
  }

  .theme-btn {
    padding: 6px 10px;
    border-radius: 6px;
    border: 1px solid var(--border-color);
    background: var(--bg-subtle);
    color: var(--text-primary);
    cursor: pointer;
  }
</style>
