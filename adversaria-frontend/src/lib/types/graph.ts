export type FinancialNodeKind =
  | "income"
  | "savings"
  | "credit"
  | "purchase"
  | "obligatory_payment"
  | "goal";

export interface FinancialNodeData {
  title: string;
  kind: FinancialNodeKind;
  amount: number;
  savingsKind?: "account" | "deposit";
  frequency?: "monthly" | "quarterly" | "yearly" | "one_time";
  incomeKind?: "fixed" | "variable";
  isVariableAmount?: boolean;
  minAmount?: number;
  maxAmount?: number;
  currency?: string;
  interestRatePercent?: number;
  termMonths?: number;
  downPayment?: number;
  schedule?: "annuity" | "differentiated";
  startDate?: string;
  endDate?: string;
  eventDate?: string;
  goalKind?: "capital" | "purchase" | "payoff_all_credits" | "payoff_credit";
  targetCreditTitle?: string;
  [key: string]: unknown;
}

export interface CanvasEdge {
  id: string;
  source: string;
  target: string;
}

export interface SavedGraph {
  id: string;
  title: string;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  updatedAt: string;
}

export interface ElementCatalogItem {
  kind: FinancialNodeKind;
  title: string;
  subtitle: string;
  defaultData: FinancialNodeData;
}

export interface GraphTemplateItem {
  id: string;
  title: string;
  build: () => { nodes: CanvasNode[]; edges: CanvasEdge[] };
}

export type CanvasNodeKind = FinancialNodeKind | "result";

export interface ResultNodeData {
  title: string;
  kind: "result";
  finalBalanceP50?: number;
  finalBalanceP10?: number;
  finalBalanceP90?: number;
  goalCloseLabel?: string;
  riskIndicatorLabel?: string;
  hasResult: boolean;
  [key: string]: unknown;
}

export interface CanvasNode {
  id: string;
  type: CanvasNodeKind;
  position: { x: number; y: number };
  data: FinancialNodeData | ResultNodeData;
}
