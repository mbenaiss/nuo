// Shared by the tool definitions, which the `nuo` MCP server bundles: constants only, no import.

export const DEADLINE_KINDS = ["payment", "termination", "renewal", "reply", "appointment", "expiry", "other"] as const;
export type DeadlineKind = (typeof DEADLINE_KINDS)[number];

export const PAPER_CATEGORIES = ["Facture", "Contrat", "Impôts", "Assurance", "Banque", "Logement", "Santé", "Administration", "Transport", "Autre"] as const;

export const TRAIN_OPERATORS = ["tgv_inoui", "intercites", "ouigo", "ter", "eurostar", "other"] as const;
export type TrainOperator = (typeof TRAIN_OPERATORS)[number];
