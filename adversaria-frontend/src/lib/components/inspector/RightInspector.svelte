<script lang="ts">
  import {
    activeGraphStore,
    selectedNodeIdStore,
    updateActiveGraphNodeData,
  } from '#lib/stores/graphs.store.ts';
  import { setHorizonMonths, simulationStore } from '#lib/stores/simulation.store.ts';
  import { runSimulationRequest } from '#lib/api/simulation.api.ts';
  import { buildSimulationDtoFromNodes } from '#lib/utils/graphToSimulationDto.ts';
  import type { FinancialNodeData } from '#lib/types/graph.ts';
  import type { RunSimulationResponse } from '#lib/types/simulation.types.ts';

  interface Props {
    onSimulationSuccess?: (response: RunSimulationResponse) => void;
    requireAuthBeforeResult?: boolean;
    onRequireAuth?: (pendingRun: () => Promise<void>) => void;
  }

  let {
    onSimulationSuccess,
    requireAuthBeforeResult = false,
    onRequireAuth,
  }: Props = $props();

  const horizonPresets = [
    { label: '6 мес.', months: 6 },
    { label: '1 год', months: 12 },
    { label: '5 лет', months: 60 },
    { label: '10 лет', months: 120 },
  ];

  const selectedNode = $derived(
    $activeGraphStore?.nodes.find((n) => n.id === $selectedNodeIdStore) ?? null,
  );

  const nodeData = $derived(
    selectedNode && selectedNode.type !== 'result'
      ? (selectedNode.data as FinancialNodeData)
      : null,
  );

  const canRun = $derived(Boolean($activeGraphStore && $activeGraphStore.nodes.length > 0));

  function patchField<K extends keyof FinancialNodeData>(
    key: K,
    value: FinancialNodeData[K],
  ) {
    if (!selectedNode || selectedNode.type === 'result') return;
    updateActiveGraphNodeData(selectedNode.id, { [key]: value });
  }

  async function executeSimulation() {
    const graph = $activeGraphStore;
    if (!graph) return;

    const { dto, error } = buildSimulationDtoFromNodes(
      graph.nodes,
      $simulationStore.horizonMonths,
    );

    if (error || !dto) {
      simulationStore.update((s) => ({
        ...s,
        error: error ?? 'Некорректные данные сценария',
      }));
      return;
    }

    simulationStore.update((s) => ({ ...s, isLoading: true, error: null }));
    try {
      const result = await runSimulationRequest(dto);
      simulationStore.update((s) => ({
        ...s,
        isLoading: false,
        error: null,
        result,
      }));
      onSimulationSuccess?.(result);
    } catch (err) {
      simulationStore.update((s) => ({
        ...s,
        isLoading: false,
        error: err instanceof Error ? err.message : 'Ошибка выполнения расчёта',
      }));
    }
  }

  async function handleCalculateClick() {
    if (requireAuthBeforeResult && onRequireAuth) {
      onRequireAuth(executeSimulation);
      return;
    }
    await executeSimulation();
  }

  function handleHorizonInput(rawValue: string) {
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    const clamped = Math.min(120, Math.max(6, Math.round(parsed)));
    setHorizonMonths(clamped);
  }
</script>

<aside class="right-inspector">
  <div class="inspector-body">
    {#if selectedNode && nodeData}
      <h2 class="inspector-title">{nodeData.title || 'Параметры элемента'}</h2>

            <div class="form-grid">
        <label class="field">
          <span class="field-label">Название</span>
          <input
            type="text"
            class="field-input"
            value={nodeData.title}
            oninput={(e) => patchField('title', e.currentTarget.value)}
          />
        </label>

        {#if nodeData.kind === 'income'}
          <div class="field">
            <span class="field-label">Тип дохода</span>
            <div class="segmented-switch" role="group" aria-label="Тип дохода">
              <button
                type="button"
                class="switch-option"
                class:active={(nodeData.incomeKind ?? 'fixed') === 'fixed'}
                onclick={() => patchField('incomeKind', 'fixed')}
              >
                Постоянный
              </button>
              <button
                type="button"
                class="switch-option"
                class:active={nodeData.incomeKind === 'variable'}
                onclick={() => patchField('incomeKind', 'variable')}
              >
                Непостоянный
              </button>
            </div>
          </div>

          <div class="field">
            <span class="field-label">Сумма</span>
            <div class="segmented-switch" role="group" aria-label="Тип суммы дохода">
              <button
                type="button"
                class="switch-option"
                class:active={!nodeData.isVariableAmount}
                onclick={() => patchField('isVariableAmount', false)}
              >
                Фиксированная
              </button>
              <button
                type="button"
                class="switch-option"
                class:active={Boolean(nodeData.isVariableAmount)}
                onclick={() =>
                  updateActiveGraphNodeData(selectedNode.id, {
                    isVariableAmount: true,
                    minAmount: nodeData.minAmount ?? nodeData.amount,
                    maxAmount: nodeData.maxAmount ?? nodeData.amount,
                  })}
              >
                Нефиксированная
              </button>
            </div>
          </div>

          {#if nodeData.isVariableAmount}
            <div class="two-cols">
              <label class="field">
                <span class="field-label">От</span>
                <div class="input-with-unit">
                  <input
                    type="number"
                    class="field-input"
                    value={nodeData.minAmount ?? 0}
                    oninput={(e) =>
                      patchField('minAmount', Number(e.currentTarget.value))}
                  />
                  <span class="unit">{nodeData.currency ?? '₽'}</span>
                </div>
              </label>
              <label class="field">
                <span class="field-label">До</span>
                <div class="input-with-unit">
                  <input
                    type="number"
                    class="field-input"
                    value={nodeData.maxAmount ?? 0}
                    oninput={(e) =>
                      patchField('maxAmount', Number(e.currentTarget.value))}
                  />
                  <span class="unit">{nodeData.currency ?? '₽'}</span>
                </div>
              </label>
            </div>
          {:else}
            <label class="field">
              <span class="field-label">Размер</span>
              <div class="input-with-unit">
                <input
                  type="number"
                  class="field-input"
                  value={nodeData.amount}
                  oninput={(e) => patchField('amount', Number(e.currentTarget.value))}
                />
                <span class="unit">{nodeData.currency ?? '₽'}</span>
              </div>
            </label>
          {/if}

          <label class="field">
            <span class="field-label">Валюта</span>
            <select
              class="field-input"
              value={nodeData.currency ?? 'RUB'}
              onchange={(e) => patchField('currency', e.currentTarget.value)}
            >
              <option value="RUB">Рубль (RUB)</option>
              <option value="BYN">Буны (BYN)</option>
              <option value="USD">Доллар (USD)</option>
              <option value="EUR">Евро (EUR)</option>
              <option value="KZT">Тенге (KZT)</option>
            </select>
          </label>

          <label class="field">
            <span class="field-label">Частота</span>
            <select
              class="field-input"
              value={nodeData.frequency ?? 'monthly'}
              onchange={(e) =>
                patchField(
                  'frequency',
                  e.currentTarget.value as 'monthly' | 'quarterly' | 'yearly',
                )}
            >
              <option value="monthly">Ежемесячно</option>
              <option value="quarterly">Ежеквартально</option>
              <option value="yearly">Ежегодно</option>
            </select>
          </label>

          {#if nodeData.incomeKind === 'variable'}
            <div class="two-cols">
              <label class="field">
                <span class="field-label">Начало</span>
                <input
                  type="date"
                  class="field-input"
                  value={nodeData.startDate ?? ''}
                  oninput={(e) => patchField('startDate', e.currentTarget.value)}
                />
              </label>
              <label class="field">
                <span class="field-label">Конец</span>
                <input
                  type="date"
                  class="field-input"
                  value={nodeData.endDate ?? ''}
                  oninput={(e) => patchField('endDate', e.currentTarget.value)}
                />
              </label>
            </div>
          {/if}
        {/if}

        {#if nodeData.kind === 'savings'}
          {@const currentSavingsKind =
            nodeData.savingsKind ??
            (nodeData.termMonths && nodeData.termMonths > 0 ? 'deposit' : 'account')}

          <div class="field">
            <span class="field-label">Тип накопления</span>
            <div class="segmented-switch" role="group" aria-label="Тип накопления">
              <button
                type="button"
                class="switch-option"
                class:active={currentSavingsKind === 'account'}
                onclick={() =>
                  updateActiveGraphNodeData(selectedNode.id, {
                    savingsKind: 'account',
                    termMonths: undefined,
                  })}
              >
                Счёт
              </button>
              <button
                type="button"
                class="switch-option"
                class:active={currentSavingsKind === 'deposit'}
                onclick={() =>
                  updateActiveGraphNodeData(selectedNode.id, {
                    savingsKind: 'deposit',
                    termMonths: nodeData.termMonths || 12,
                  })}
              >
                Вклад
              </button>
            </div>
          </div>

          <label class="field">
            <span class="field-label">Начальная сумма</span>
            <div class="input-with-unit">
              <input
                type="number"
                class="field-input"
                value={nodeData.amount}
                oninput={(e) => patchField('amount', Number(e.currentTarget.value))}
              />
              <span class="unit">₽</span>
            </div>
          </label>

          <label class="field">
            <span class="field-label">Ставка (% годовых)</span>
            <input
              type="number"
              step="0.1"
              class="field-input"
              value={nodeData.interestRatePercent ?? 0}
              oninput={(e) =>
                patchField('interestRatePercent', Number(e.currentTarget.value))}
            />
          </label>

          {#if currentSavingsKind === 'deposit'}
            <label class="field">
              <span class="field-label">Период (месяцев)</span>
              <input
                type="number"
                min="1"
                class="field-input"
                value={nodeData.termMonths ?? 12}
                oninput={(e) => patchField('termMonths', Number(e.currentTarget.value))}
              />
            </label>
          {/if}
        {/if}

        {#if nodeData.kind === 'credit'}
          {@const currentCreditKind =
            (nodeData.creditKind as string | undefined) ??
            (nodeData.title.toLowerCase().includes('ипотек')
              ? 'mortgage'
              : nodeData.title.toLowerCase().includes('авто')
                ? 'car_loan'
                : 'consumer')}

          <label class="field">
            <span class="field-label">Тип кредита</span>
            <select
              class="field-input"
              value={currentCreditKind}
              onchange={(e) => {
                const kind = e.currentTarget.value;
                const hasDownPayment = kind === 'mortgage' || kind === 'car_loan';
                updateActiveGraphNodeData(selectedNode.id, {
                  creditKind: kind,
                  downPayment: hasDownPayment ? (nodeData.downPayment ?? 0) : 0,
                });
              }}
            >
              <option value="consumer">Потребительский</option>
              <option value="mortgage">Ипотечный</option>
              <option value="car_loan">Автокредит</option>
              <option value="credit_card">Кредитная карта</option>
              <option value="education">Образовательный кредит</option>
              <option value="refinancing">Рефинансирование</option>
            </select>
          </label>

          <label class="field">
            <span class="field-label">Сумма</span>
            <div class="input-with-unit">
              <input
                type="number"
                class="field-input"
                value={nodeData.amount}
                oninput={(e) => patchField('amount', Number(e.currentTarget.value))}
              />
              <span class="unit">₽</span>
            </div>
          </label>

          {#if currentCreditKind === 'mortgage' || currentCreditKind === 'car_loan'}
            <label class="field">
              <span class="field-label">Первоначальный взнос</span>
              <div class="input-with-unit">
                <input
                  type="number"
                  min="0"
                  class="field-input"
                  value={nodeData.downPayment ?? 0}
                  oninput={(e) =>
                    patchField('downPayment', Number(e.currentTarget.value))}
                />
                <span class="unit">₽</span>
              </div>
            </label>
          {/if}

          <label class="field">
            <span class="field-label">Процент (% годовых)</span>
            <input
              type="number"
              step="0.1"
              class="field-input"
              value={nodeData.interestRatePercent ?? 0}
              oninput={(e) =>
                patchField('interestRatePercent', Number(e.currentTarget.value))}
            />
          </label>

          <label class="field">
            <span class="field-label">Срок (месяцев)</span>
            <input
              type="number"
              class="field-input"
              value={nodeData.termMonths ?? 12}
              oninput={(e) => patchField('termMonths', Number(e.currentTarget.value))}
            />
          </label>

          <div class="field">
            <span class="field-label">График платежей</span>
            <div class="segmented-switch" role="group" aria-label="График платежей">
              <button
                type="button"
                class="switch-option"
                class:active={(nodeData.schedule ?? 'annuity') === 'annuity'}
                onclick={() => patchField('schedule', 'annuity')}
              >
                Аннуитетный
              </button>
              <button
                type="button"
                class="switch-option"
                class:active={nodeData.schedule === 'differentiated'}
                onclick={() => patchField('schedule', 'differentiated')}
              >
                Дифференцир.
              </button>
            </div>
          </div>

          <label class="field">
            <span class="field-label">Начало выплат</span>
            <input
              type="date"
              class="field-input"
              value={nodeData.startDate ?? ''}
              oninput={(e) => patchField('startDate', e.currentTarget.value)}
            />
          </label>
        {/if}

        {#if nodeData.kind === 'purchase'}
          <label class="field">
            <span class="field-label">Размер</span>
            <div class="input-with-unit">
              <input
                type="number"
                class="field-input"
                value={nodeData.amount}
                oninput={(e) => patchField('amount', Number(e.currentTarget.value))}
              />
              <span class="unit">₽</span>
            </div>
          </label>

          <label class="field">
            <span class="field-label">Дата покупки</span>
            <input
              type="date"
              class="field-input"
              value={nodeData.eventDate ?? ''}
              oninput={(e) => patchField('eventDate', e.currentTarget.value)}
            />
          </label>
        {/if}

        {#if nodeData.kind === 'obligatory_payment'}
          <div class="field">
            <span class="field-label">Сумма</span>
            <div class="segmented-switch" role="group" aria-label="Тип суммы обязательной выплаты">
              <button
                type="button"
                class="switch-option"
                class:active={!nodeData.isVariableAmount}
                onclick={() => patchField('isVariableAmount', false)}
              >
                Фиксированная
              </button>
              <button
                type="button"
                class="switch-option"
                class:active={Boolean(nodeData.isVariableAmount)}
                onclick={() =>
                  updateActiveGraphNodeData(selectedNode.id, {
                    isVariableAmount: true,
                    minAmount: nodeData.minAmount ?? nodeData.amount,
                    maxAmount: nodeData.maxAmount ?? nodeData.amount,
                  })}
              >
                Нефиксированная
              </button>
            </div>
          </div>

          {#if nodeData.isVariableAmount}
            <div class="two-cols">
              <label class="field">
                <span class="field-label">От</span>
                <div class="input-with-unit">
                  <input
                    type="number"
                    class="field-input"
                    value={nodeData.minAmount ?? 0}
                    oninput={(e) =>
                      patchField('minAmount', Number(e.currentTarget.value))}
                  />
                  <span class="unit">₽</span>
                </div>
              </label>
              <label class="field">
                <span class="field-label">До</span>
                <div class="input-with-unit">
                  <input
                    type="number"
                    class="field-input"
                    value={nodeData.maxAmount ?? 0}
                    oninput={(e) =>
                      patchField('maxAmount', Number(e.currentTarget.value))}
                  />
                  <span class="unit">₽</span>
                </div>
              </label>
            </div>
          {:else}
            <label class="field">
              <span class="field-label">Размер</span>
              <div class="input-with-unit">
                <input
                  type="number"
                  class="field-input"
                  value={nodeData.amount}
                  oninput={(e) => patchField('amount', Number(e.currentTarget.value))}
                />
                <span class="unit">₽</span>
              </div>
            </label>
          {/if}

          <label class="field">
            <span class="field-label">Частота</span>
            <select
              class="field-input"
              value={nodeData.frequency ?? 'monthly'}
              onchange={(e) =>
                patchField(
                  'frequency',
                  e.currentTarget.value as
                    | 'monthly'
                    | 'quarterly'
                    | 'yearly'
                    | 'one_time',
                )}
            >
              <option value="monthly">Ежемесячно</option>
              <option value="quarterly">Ежеквартально</option>
              <option value="yearly">Ежегодно</option>
              <option value="one_time">Разово</option>
            </select>
          </label>
        {/if}

        {#if nodeData.kind === 'goal'}
          <div class="field">
            <span class="field-label">Тип цели</span>
            <div class="segmented-switch" role="group" aria-label="Тип цели">
              <button
                type="button"
                class="switch-option"
                class:active={(nodeData.goalKind ?? 'capital') === 'capital'}
                onclick={() => patchField('goalKind', 'capital')}
              >
                Накопить
              </button>
              <button
                type="button"
                class="switch-option"
                class:active={nodeData.goalKind === 'purchase'}
                onclick={() => patchField('goalKind', 'purchase')}
              >
                Покупка
              </button>
            </div>
          </div>

          <label class="field">
            <span class="field-label">Целевая сумма</span>
            <div class="input-with-unit">
              <input
                type="number"
                class="field-input"
                value={nodeData.amount}
                oninput={(e) => patchField('amount', Number(e.currentTarget.value))}
              />
              <span class="unit">₽</span>
            </div>
          </label>
        {/if}
      </div>
    {:else}
      <p class="empty-hint">
        Выберите элемент на доске, чтобы настроить его параметры
      </p>
    {/if}
  </div>

  <div class="run-footer">
    <div class="horizon-title">Горизонт прогноза</div>
    <div class="horizon-subtitle">На какой срок рассчитать ваш бюджет?</div>

    <div class="horizon-input-row">
      <div class="input-with-unit">
        <input
          type="number"
          min="6"
          max="120"
          step="1"
          class="field-input"
          aria-label="Срок прогноза в месяцах"
          value={$simulationStore.horizonMonths}
          onchange={(e) => handleHorizonInput(e.currentTarget.value)}
        />
        <span class="unit">мес.</span>
      </div>
    </div>

    <div class="presets-row">
      {#each horizonPresets as preset (preset.months)}
        <button
          type="button"
          class="preset-btn"
          class:active={$simulationStore.horizonMonths === preset.months}
          onclick={() => setHorizonMonths(preset.months)}
        >
          {preset.label}
        </button>
      {/each}
    </div>

    {#if $simulationStore.error}
      <p class="error-box">{$simulationStore.error}</p>
    {/if}

    <button
      type="button"
      class="calculate-btn"
      disabled={!canRun || $simulationStore.isLoading}
      onclick={handleCalculateClick}
    >
      {$simulationStore.isLoading ? 'Расчёт...' : 'Рассчитать'}
    </button>
  </div>
</aside>

<style>
  .right-inspector {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    height: 100%;
    padding: 18px 16px;
    background: var(--bg-surface);
    color: var(--text-primary);
    border-left: 1px solid var(--border-color);
    overflow-y: auto;
  }

  .inspector-title {
    margin: 0 0 16px;
    font-size: 20px;
    font-weight: 700;
  }

  .empty-hint {
    margin: 8px 0 0;
    font-size: 13px;
    color: var(--text-muted);
  }

  .form-grid {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .two-cols {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .field-label {
    font-size: 13px;
    font-weight: 500;
  }

  .field-input {
    width: 100%;
    height: 36px;
    padding: 0 10px;
    border-radius: 8px;
    border: 1px solid var(--border-color);
    background: var(--bg-surface);
    color: var(--text-primary);
    font-size: 14px;
  }

  .field-input:focus {
    outline: none;
    border-color: var(--accent-primary);
  }

  .input-with-unit {
    position: relative;
    display: flex;
    align-items: center;
  }

  .unit {
    position: absolute;
    right: 10px;
    font-size: 13px;
    color: var(--text-muted);
    pointer-events: none;
  }

  .run-footer {
    padding-top: 16px;
    margin-top: 20px;
    border-top: 1px solid var(--border-color);
  }

  .horizon-title {
    font-size: 16px;
    font-weight: 700;
  }

   .horizon-input-row {
    margin-bottom: 8px;
  }

  .horizon-subtitle {
    font-size: 12px;
    color: var(--text-muted);
    margin-top: 2px;
    margin-bottom: 12px;
  }

  .presets-row {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 6px;
    margin-bottom: 14px;
  }

  .preset-btn {
    height: 34px;
    border-radius: 8px;
    border: 1px solid var(--border-color);
    background: var(--bg-surface);
    color: var(--text-primary);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
  }

  .preset-btn.active {
    border-color: var(--accent-primary);
    background: rgba(21, 140, 94, 0.12);
    color: var(--accent-primary);
    font-weight: 600;
  }

  .error-box {
    margin: 0 0 10px;
    padding: 8px 10px;
    border-radius: 8px;
    background: rgba(211, 47, 47, 0.12);
    color: #d32f2f;
    font-size: 12px;
  }

  .calculate-btn {
    width: 100%;
    height: 44px;
    border: none;
    border-radius: 10px;
    background: var(--accent-primary);
    color: var(--accent-contrast);
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
  }

  .calculate-btn:hover:not(:disabled) {
    background: var(--accent-hover);
  }

  .calculate-btn:disabled {
    background: #bdbdbd;
    color: #ffffff;
    cursor: not-allowed;
  }

  .segmented-switch {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px;
    padding: 3px;
    border-radius: 9px;
    border: 1px solid var(--border-color);
    background: var(--bg-subtle);
  }

  .switch-option {
    height: 32px;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: var(--text-muted);
    font-size: 12.5px;
    font-weight: 500;
    cursor: pointer;
    transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
  }

  .switch-option:hover {
    color: var(--text-primary);
  }

  .switch-option.active {
    background: var(--bg-surface);
    color: var(--text-primary);
    font-weight: 600;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  }
</style>