import type {
  CanvasEdge,
  CanvasNode,
  ElementCatalogItem,
  FinancialNodeData,
  FinancialNodeKind,
  GraphTemplateItem,
} from "#lib/types/graph.ts";

export const SIX_ELEMENTS: ElementCatalogItem[] = [
  {
    kind: "income",
    title: "Доход",
    subtitle: "Зарплата или пенсия",
    defaultData: {
      title: "Доход",
      kind: "income",
      incomeKind: "fixed",
      amount: 100000,
      frequency: "monthly",
      currency: "RUB",
      startDate: "2026-10-25",
    },
  },
  {
    kind: "savings",
    title: "Накопления",
    subtitle: "То, что сейчас на руках",
    defaultData: {
      title: "Накопления",
      kind: "savings",
      amount: 10000,
      interestRatePercent: 13,
      termMonths: 12,
    },
  },
  {
    kind: "credit",
    title: "Кредит",
    subtitle: "Ипотека, автокредит, займы",
    defaultData: {
      title: "Кредит",
      kind: "credit",
      amount: 1000000,
      interestRatePercent: 14,
      termMonths: 12,
      schedule: "annuity",
      startDate: "2026-10-25",
    },
  },
  {
    kind: "purchase",
    title: "Покупка",
    subtitle: "Планируемая трата",
    defaultData: {
      title: "Покупка",
      kind: "purchase",
      amount: 100000,
      eventDate: "2027-05-01",
    },
  },
  {
    kind: "obligatory_payment",
    title: "Регулярные выплаты",
    subtitle: "ЖКХ и прочие расходы",
    defaultData: {
      title: "Регулярные выплаты",
      kind: "obligatory_payment",
      amount: 10000,
      frequency: "monthly",
    },
  },
  {
    kind: "goal",
    title: "Цель",
    subtitle: "Накопление или закрытие долга",
    defaultData: {
      title: "Цель",
      kind: "goal",
      goalKind: "capital",
      amount: 1000000,
    },
  },
];

export function createNodeFromKind(
  kind: FinancialNodeKind,
  position: { x: number; y: number },
  overrides?: Partial<FinancialNodeData>,
): CanvasNode {
  const base = SIX_ELEMENTS.find((item) => item.kind === kind);
  const id = `${kind}-${crypto.randomUUID().slice(0, 8)}`;

  return {
    id,
    type: kind,
    position,
    data: {
      ...(base?.defaultData ?? {
        title: "Элемент",
        kind,
        amount: 0,
      }),
      ...overrides,
      kind,
    },
  };
}

export const POPULAR_TEMPLATES: GraphTemplateItem[] = [
  {
    id: "mortgage-apartment",
    title: "Ипотека на квартиру",
    build: () => {
      const n1 = createNodeFromKind(
        "income",
        { x: 260, y: 40 },
        {
          title: "Доход",
          incomeKind: "fixed",
          amount: 180000,
          frequency: "monthly",
        },
      );
      const n2 = createNodeFromKind(
        "obligatory_payment",
        { x: 260, y: 180 },
        {
          title: "Регулярные выплаты",
          amount: 45000,
          frequency: "monthly",
        },
      );
      const n3 = createNodeFromKind(
        "savings",
        { x: 260, y: 320 },
        {
          title: "Накопления",
          amount: 1500000,
          interestRatePercent: 13,
        },
      );
      const n4 = createNodeFromKind(
        "credit",
        { x: 260, y: 460 },
        {
          title: "Ипотека",
          amount: 6000000,
          downPayment: 1500000,
          interestRatePercent: 16,
          termMonths: 120,
          schedule: "annuity",
        },
      );
      const n5 = createNodeFromKind(
        "goal",
        { x: 260, y: 600 },
        {
          title: "Квартира",
          goalKind: "purchase",
          amount: 6000000,
        },
      );

      const edges: CanvasEdge[] = [
        { id: `e-${n1.id}-${n2.id}`, source: n1.id, target: n2.id },
        { id: `e-${n2.id}-${n3.id}`, source: n2.id, target: n3.id },
        { id: `e-${n3.id}-${n4.id}`, source: n3.id, target: n4.id },
        { id: `e-${n4.id}-${n5.id}`, source: n4.id, target: n5.id },
      ];

      return { nodes: [n1, n2, n3, n4, n5], edges };
    },
  },
  {
    id: "car-loan",
    title: "Автокредит",
    build: () => {
      const n1 = createNodeFromKind(
        "income",
        { x: 260, y: 60 },
        {
          title: "Доход",
          incomeKind: "fixed",
          amount: 140000,
          frequency: "monthly",
        },
      );
      const n2 = createNodeFromKind(
        "savings",
        { x: 260, y: 200 },
        {
          title: "Накопления",
          amount: 400000,
          interestRatePercent: 12,
        },
      );
      const n3 = createNodeFromKind(
        "credit",
        { x: 260, y: 340 },
        {
          title: "Автокредит",
          amount: 1500000,
          downPayment: 300000,
          interestRatePercent: 18,
          termMonths: 36,
          schedule: "annuity",
        },
      );
      const n4 = createNodeFromKind(
        "goal",
        { x: 260, y: 480 },
        {
          title: "Покупка авто",
          goalKind: "purchase",
          amount: 1500000,
        },
      );

      return {
        nodes: [n1, n2, n3, n4],
        edges: [
          { id: `e-${n1.id}-${n2.id}`, source: n1.id, target: n2.id },
          { id: `e-${n2.id}-${n3.id}`, source: n2.id, target: n3.id },
          { id: `e-${n3.id}-${n4.id}`, source: n3.id, target: n4.id },
        ],
      };
    },
  },
  {
    id: "down-payment-loan",
    title: "Кредит на первый взнос",
    build: () => {
      const n1 = createNodeFromKind(
        "income",
        { x: 260, y: 60 },
        {
          title: "Доход",
          incomeKind: "fixed",
          amount: 150000,
          frequency: "monthly",
        },
      );
      const n2 = createNodeFromKind(
        "credit",
        { x: 260, y: 210 },
        {
          title: "Кредит на первый взнос",
          amount: 800000,
          interestRatePercent: 19,
          termMonths: 24,
          schedule: "differentiated",
        },
      );
      const n3 = createNodeFromKind(
        "goal",
        { x: 260, y: 360 },
        {
          title: "Накопить первый взнос",
          goalKind: "capital",
          amount: 1200000,
        },
      );

      return {
        nodes: [n1, n2, n3],
        edges: [
          { id: `e-${n1.id}-${n2.id}`, source: n1.id, target: n2.id },
          { id: `e-${n2.id}-${n3.id}`, source: n2.id, target: n3.id },
        ],
      };
    },
  },
];
