// Tipos centrais do Ciberseg.

export type Severity = "low" | "medium" | "high" | "critical";
export type DecisionId = "close_fp" | "escalate_doubt" | "escalate_tp";

export interface Feedback {
  title: string;
  explanation: string;
  how_to_check: string;
}

export interface Option {
  id: string;
  label: string;
  correct: boolean;
  points: number;
  feedback?: Feedback;
}

export interface LogEvent {
  id: string;
  ts: string;
  source: string;
  event_id?: number;
  summary: string;
  fields: Record<string, string>;
  visible: string[];
  relevant: boolean;
}

export interface Enrichment {
  key: string;
  provider: string;
  data: Record<string, string>;
}

export interface ChoiceQuestion {
  prompt: string;
  options: Option[];
}

export interface TapQuestion {
  prompt: string;
  answer: string[];
  points: number;
  tap_feedback: Record<string, Feedback>;
  default_feedback: Feedback;
}

export type StepKey = "decision" | "severity" | "who" | "when" | "where" | "what" | "why" | "iocs";

/** Evidência que o analista devia ter examinado (para o walkthrough). */
export interface KeyEvidence {
  kind: "event" | "lookup";
  ref: string; // id do evento ou valor consultado na Intel
  label: string;
}

export interface Case {
  id: string; // cid: "<família>~<seed>"
  family: string;
  level: number;
  title: string;
  category: string;
  mitre?: { tactic: string; technique_id: string; technique_name: string };
  alert: {
    rule_id: string;
    rule_description: string;
    rule_level: number;
    severity: Severity;
    ts: string;
    agent: string;
    fields: Record<string, string>;
  };
  events: LogEvent[];
  enrichment: Enrichment[];
  steps: {
    decision: ChoiceQuestion;
    severity: ChoiceQuestion;
    who: TapQuestion;
    when: TapQuestion;
    where: TapQuestion;
    what: ChoiceQuestion;
    why: ChoiceQuestion;
    iocs: TapQuestion;
  };
  /** Pistas específicas do caso, em escada (custam pontos). */
  hints: Partial<Record<StepKey, string[]>>;
  keyEvidence: KeyEvidence[];
  queries: { tool: string; query: string }[];
  debrief: string;
}

export type Answers = Partial<Record<StepKey, string | string[]>>;

export interface Attempt {
  cid: string;
  family: string;
  level: number;
  at: string;
  score: number;
  answers: Answers;
  truthDecision: DecisionId;
  decision: DecisionId | null;
  passed: boolean;
  hintsUsed: number;
  hints: Partial<Record<StepKey, number>>;
  helpUsed: number;
  /** ids de eventos examinados + "lk:<valor>" para consultas à Intel */
  examined: string[];
}

/** Caso em curso (só em memória). */
export interface Session {
  assigned: boolean;
  tab: "alert" | "playbook" | "logs" | "intel";
  visited: string[];
  answers: Answers;
  filter: string | null;
  lookups: string[];
  raw: string[];
  /** eventos/valores com que o aluno interagiu */
  examined: string[];
  hints: Partial<Record<StepKey, number>>;
  helpUsed: number;
}

export interface Profile {
  name: string;
  avatar: string;
  createdAt: string;
}
