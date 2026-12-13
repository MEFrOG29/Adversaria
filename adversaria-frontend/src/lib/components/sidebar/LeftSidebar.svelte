<script lang="ts">
  import { SIX_ELEMENTS, POPULAR_TEMPLATES } from '#lib/data/graph-catalog.ts';
  import type { FinancialNodeKind } from '#lib/types/graph.ts';
  import { theme, type ThemeMode } from '#lib/stores/theme.store.ts';
  import { authStore } from '#lib/stores/auth.store.ts';
  import {
    openDeleteGraphModal,
    openLoginModal,
    openLogoutModal,
  } from '#lib/stores/ui.store.ts';
  import {
    activeGraphIdStore,
    activeGraphStore,
    addElementToActiveGraph,
    applyTemplateToActiveGraph,
    clearActiveGraph,
    graphsStore,
    renameActiveGraph,
    saveCurrentGraph,
  } from '#lib/stores/graphs.store.ts';

  const NODE_ICONS: Record<FinancialNodeKind, string> = {
  income: './icons/income.svg',
  savings: '/icons/savings.svg',
  credit: '/icons/credit.svg',
  purchase: '/icons/purchase.svg',
  obligatory_payment: '/icons/obligatory_payment.svg',
  goal: '/icons/goal.svg',
};

  let brandMenuOpen = $state(false);
  let themeSubmenuOpen = $state(false);
  let elementsOpen = $state(true);
  let templatesOpen = $state(true);
  let userMenuOpen = $state(false);
  let graphListOpen = $state(false);

  let editingTitle = $state(false);
  let draftTitle = $state('');

  function handleWindowKeydown(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      saveCurrentGraph();
      brandMenuOpen = false;
    }
    if (event.key === 'Escape') {
      brandMenuOpen = false;
      themeSubmenuOpen = false;
      userMenuOpen = false;
      graphListOpen = false;
      editingTitle = false;
    }
  }

  function startRename() {
    draftTitle = $activeGraphStore?.title ?? 'Новый граф 1';
    editingTitle = true;
  }

  function commitRename() {
    if (draftTitle.trim()) {
      renameActiveGraph(draftTitle);
    }
    editingTitle = false;
  }

  function selectTheme(mode: ThemeMode) {
    theme.set(mode);
    brandMenuOpen = false;
    themeSubmenuOpen = false;
  }

  function handleDragStart(event: DragEvent, kind: FinancialNodeKind) {
    if (!event.dataTransfer) return;
    event.dataTransfer.setData('application/x-adversaria-node', kind);
    event.dataTransfer.effectAllowed = 'copy';
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<aside class="left-sidebar">
  <div class="top-section">
    <!-- Логотип + выпадающее меню -->
    <div class="brand-header">
      <button
        type="button"
        class="brand-btn"
        onclick={() => {
          brandMenuOpen = !brandMenuOpen;
          themeSubmenuOpen = false;
        }}
      >
        <img src="/icons/logo.svg" alt="Адверсария" class="brand-logo-img" />
        <svg
  class="chevron"
  class:open={brandMenuOpen}
  width="14"
  height="14"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.2"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <polyline points="6 9 12 15 18 9" />
</svg>
      </button>

      {#if brandMenuOpen}
        <div class="popover-menu brand-popover">
          <button
            type="button"
            class="menu-item"
            onclick={() => {
              saveCurrentGraph();
              brandMenuOpen = false;
            }}
          >
            <span>Сохранить</span>
            <span class="shortcut">Ctrl S</span>
          </button>

          <button
            type="button"
            class="menu-item"
            onclick={() => {
              clearActiveGraph();
              brandMenuOpen = false;
            }}
          >
            <span>Очистить граф</span>
          </button>

          <div class="theme-accordion">
            <button
              type="button"
              class="menu-item"
              onclick={() => (themeSubmenuOpen = !themeSubmenuOpen)}
            >
              <span>Тема</span>
              <span class="submenu-arrow" class:open={themeSubmenuOpen}>›</span>
            </button>

            {#if themeSubmenuOpen}
              <div class="theme-sublist">
                <button
                  type="button"
                  class="menu-item sub-item"
                  onclick={() => selectTheme('light')}
                >
                  <span>Светлая</span>
                  {#if $theme === 'light'}<span>✓</span>{/if}
                </button>
                <button
                  type="button"
                  class="menu-item sub-item"
                  onclick={() => selectTheme('dark')}
                >
                  <span>Тёмная</span>
                  {#if $theme === 'dark'}<span>✓</span>{/if}
                </button>
              </div>
            {/if}
          </div>
        </div>
      {/if}
    </div>

    <!-- Название активного графа -->
    <div class="active-graph-row">
      {#if editingTitle}
        <input
          type="text"
          class="title-input"
          bind:value={draftTitle}
          onblur={commitRename}
          onkeydown={(e) => {
            if (e.key === 'Enter') commitRename();
          }}
        />
      {:else}
        <span class="active-graph-title">
          {$activeGraphStore?.title ?? 'Новый граф 1'}
        </span>
        <button
          type="button"
          class="icon-btn"
          title="Переименовать граф"
          onclick={startRename}
        >
          ✎
        </button>
      {/if}
    </div>

    <!-- Секция 6 элементов -->
    <div class="section">
      <button
        type="button"
        class="section-toggle"
        onclick={() => (elementsOpen = !elementsOpen)}
      >
        <span>Элементы</span>
        <svg
  class="chevron"
  class:open={elementsOpen}
  width="14"
  height="14"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.2"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <polyline points="6 9 12 15 18 9" />
</svg>
      </button>

      {#if elementsOpen}
         <div class="items-list">
          {#each SIX_ELEMENTS as item (item.kind)}
            <div
              class="catalog-card"
              role="listitem"
              draggable="true"
              ondragstart={(e) => handleDragStart(e, item.kind)}
            >
              <div class="card-left">
                <img src={NODE_ICONS[item.kind]} alt="" class="item-icon" class:is-goal={item.kind === 'goal'}/>
                <div class="card-text">
                  <div class="card-title">{item.title}</div>
                  <div class="card-subtitle">{item.subtitle}</div>
                </div>
              </div>
              <button
                type="button"
                class="add-btn"
                title="Добавить {item.title}"
                onclick={() => addElementToActiveGraph(item.kind)}
              >
                +
              </button>
            </div>
          {/each}
        </div>
      {/if}
    </div>

    <!-- Популярные шаблоны -->
    <div class="section">
      <button
        type="button"
        class="section-toggle"
        onclick={() => (templatesOpen = !templatesOpen)}
      >
        <span>Популярные шаблоны</span>
        <svg
  class="chevron"
  class:open={templatesOpen}
  width="14"
  height="14"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.2"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <polyline points="6 9 12 15 18 9" />
</svg>
      </button>

      {#if templatesOpen}
        <div class="items-list">
          {#each POPULAR_TEMPLATES as tpl (tpl.id)}
            <div class="template-card">
              <span class="template-title">{tpl.title}</span>
              <button
                type="button"
                class="add-btn"
                title="Применить шаблон «{tpl.title}»"
                onclick={() => applyTemplateToActiveGraph(tpl.id)}
              >
                +
              </button>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  </div>

  <!-- Нижний блок: список сохранённых графов и аккаунт -->
  <div class="bottom-section">
    {#if graphListOpen}
      <div class="saved-graphs-panel">
        {#each $graphsStore as graph (graph.id)}
          <div
            class="saved-graph-row"
            class:active={graph.id === $activeGraphIdStore}
          >
            <button
              type="button"
              class="saved-graph-select"
              onclick={() => {
                activeGraphIdStore.set(graph.id);
                graphListOpen = false;
              }}
            >
              {graph.title}
            </button>
            <button
              type="button"
              class="trash-btn"
              title="Удалить граф"
              onclick={() => openDeleteGraphModal(graph.id, graph.title)}
            >
              🗑
            </button>
          </div>
        {/each}
      </div>
    {/if}

    {#if $authStore.isAuthenticated && $authStore.user}
      {#if userMenuOpen}
        <div class="user-menu-panel">
          <button
            type="button"
            class="menu-item"
            onclick={() => {
              graphListOpen = !graphListOpen;
              userMenuOpen = false;
            }}
          >
            <span>История графов</span>
            <span>›</span>
          </button>
          <button
            type="button"
            class="menu-item"
            onclick={() => {
              userMenuOpen = false;
              openLogoutModal();
            }}
          >
            <span>Выйти</span>
          </button>
        </div>
      {/if}

      <button
        type="button"
        class="account-trigger"
        onclick={() => (userMenuOpen = !userMenuOpen)}
      >
        <span>{$authStore.user.login}</span>
        <svg
  class="chevron"
  class:open={userMenuOpen}
  width="14"
  height="14"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.2"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <polyline points="6 9 12 15 18 9" />
</svg>
      </button>
    {:else}
      <button
        type="button"
        class="account-trigger"
        onclick={() => openLoginModal()}
      >
        <span>Войти в аккаунт</span>
      </button>
    {/if}
  </div>
</aside>

<style>
  .left-sidebar {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    height: 100%;
    padding: 16px;
    background: var(--bg-surface);
    color: var(--text-primary);
    border-right: 1px solid var(--border-color);
    overflow-y: auto;
  }

  .brand-header {
    position: relative;
    margin-bottom: 12px;
  }

  .brand-btn {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--text-primary);
    cursor: pointer;
  }

  .popover-menu {
    position: absolute;
    z-index: 50;
    min-width: 170px;
    padding: 6px;
    border-radius: 10px;
    border: 1px solid var(--border-color);
    background: var(--bg-surface);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.14);
  }

  .brand-popover {
    top: 100%;
    left: 0;
    margin-top: 6px;
  }

   .theme-accordion {
    display: flex;
    flex-direction: column;
  }

  .submenu-arrow {
    display: inline-block;
    transition: transform 0.15s ease;
  }

  .submenu-arrow.open {
    transform: rotate(90deg);
  }

  .theme-sublist {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin-top: 2px;
    padding-left: 10px;
    border-left: 1px solid var(--border-color);
    margin-left: 10px;
  }

  .sub-item {
    padding: 6px 8px;
    font-size: 12.5px;
  }

  .menu-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 8px 10px;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: var(--text-primary);
    font-size: 13px;
    text-align: left;
    cursor: pointer;
  }

  .menu-item:hover {
    background: var(--bg-subtle);
  }

  .shortcut {
    font-size: 11px;
    color: var(--text-muted);
  }

  .active-graph-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 16px;
    padding-bottom: 10px;
    border-bottom: 1px solid var(--border-color);
  }

  .active-graph-title {
    font-size: 14px;
    font-weight: 600;
  }

  .title-input {
    width: 100%;
    padding: 4px 8px;
    border-radius: 6px;
    border: 1px solid var(--accent-primary);
    background: var(--bg-surface);
    color: var(--text-primary);
    font-size: 14px;
  }

  .icon-btn {
    border: none;
    background: transparent;
    color: var(--text-muted);
    cursor: pointer;
  }

  .section {
    margin-bottom: 16px;
  }

  .section-toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 4px 0;
    margin-bottom: 8px;
    border: none;
    background: transparent;
    color: var(--text-primary);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
  }

  .items-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .catalog-card,
  .template-card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 10px 12px;
    border-radius: 10px;
    border: 1px solid var(--border-color);
    background: var(--bg-surface);
    cursor: grab;
  }

  .catalog-card:hover,
  .template-card:hover {
    border-color: var(--accent-primary);
  }

  .card-title,
  .template-title {
    font-size: 13px;
    font-weight: 600;
  }

  .card-subtitle {
    font-size: 11px;
    color: var(--text-muted);
    margin-top: 2px;
  }

  .add-btn {
    flex-shrink: 0;
    width: 24px;
    height: 24px;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: var(--text-primary);
    font-size: 16px;
    cursor: pointer;
  }

  .add-btn:hover {
    background: var(--bg-subtle);
    color: var(--accent-primary);
  }

  .bottom-section {
    position: relative;
    padding-top: 12px;
    border-top: 1px solid var(--border-color);
  }

  .saved-graphs-panel,
  .user-menu-panel {
    margin-bottom: 8px;
    padding: 6px;
    border-radius: 10px;
    border: 1px solid var(--border-color);
    background: var(--bg-surface);
  }

  .saved-graph-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-radius: 6px;
  }

  .saved-graph-row.active {
    background: var(--bg-subtle);
  }

  .saved-graph-select {
    flex: 1;
    padding: 6px 8px;
    border: none;
    background: transparent;
    color: var(--text-primary);
    font-size: 13px;
    text-align: left;
    cursor: pointer;
  }

  .trash-btn {
    padding: 4px 8px;
    border: none;
    background: transparent;
    cursor: pointer;
  }

  .account-trigger {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 8px 4px;
    border: none;
    background: transparent;
    color: var(--text-primary);
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
  }

  .chevron {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    transform-origin: center;
    transition: transform 0.2s ease;
  }

  .chevron.open {
    transform: rotate(180deg);
  }

    .brand-logo-img {
    height: 32px;
    width: auto;
    display: block;
    object-fit: contain;
  }

  .card-left {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .item-icon {
    width: 22px;
    height: 22px;
    flex-shrink: 0;
    object-fit: contain;
  }

  :global([data-theme='dark']) .brand-logo-img,
  :global([data-theme='dark']) .item-icon {
    filter: invert(1);
  }

.item-icon.is-goal {
  filter: invert(1);
}

:global([data-theme='dark']) .item-icon.is-goal {
  filter: none;
}
</style>