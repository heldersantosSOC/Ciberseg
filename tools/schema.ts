// =====================================================================
// SOC L1 Trainer — Esquema de um caso (v0.1)
// Cada caso é um ficheiro JSON que obedece a este tipo.
// A correção é 100% determinística: compara respostas com ground_truth.
// =====================================================================

export type Severity = "low" | "medium" | "high" | "critical";

/** Decisões possíveis no losango "IS IT NORMAL?" do fluxograma. */
export type Decision = "close_fp" | "escalate_doubt" | "escalate_tp";

export type Category =
  | "brute_force"
  | "phishing"
  | "malware_hash"
  | "powershell"
  | "anomalous_login";

export interface Feedback {
  title: string;        // ex: "Ignoraste o login com sucesso"
  explanation: string;  // porque está errado (ligado AO erro concreto)
  how_to_check: string; // o que devia ter verificado e como
}

/** Opção de escolha múltipla. Cada opção errada TEM de ter feedback. */
export interface Option {
  id: string;
  label: string;
  correct: boolean;
  points: number;       // permite crédito parcial (ex: escalar por dúvida num TP)
  feedback?: Feedback;  // obrigatório se correct === false
}

/** Evento de log, já "curado" para ecrã pequeno. */
export interface LogEvent {
  id: string;
  ts: string;                         // ISO 8601, UTC
  source: "windows_security" | "sysmon" | "sshd" | "proxy" | "email_gateway";
  event_id?: number;                  // ex: 4625, 4624, 4688
  summary: string;                    // 1 linha legível (cabeçalho do cartão)
  fields: Record<string, string>;     // todos os campos do evento
  visible: string[];                  // campos mostrados por defeito (inclui distratores)
  relevant: boolean;                  // true = faz parte da história; false = ruído
}

/** Enriquecimento simulado (VirusTotal, inventário, tickets...). */
export interface Enrichment {
  key: string;                        // valor consultado (IP, hash, user, host)
  provider: "threat_intel" | "asset_inventory" | "identity" | "helpdesk";
  data: Record<string, string>;
}

/** Pergunta de "tocar no log": o aluno toca num valor de um campo. */
export interface TapQuestion {
  prompt: string;
  answer: string[];                   // valor(es) correto(s)
  points: number;
  tap_feedback: Record<string, Feedback>; // feedback por valor errado específico
  default_feedback: Feedback;         // para qualquer outro valor errado
}

export interface Case {
  id: string;
  version: number;
  title: string;
  category: Category;
  difficulty: 1 | 2 | 3;
  twin_id: string;                    // caso gémeo (TP <-> FP)
  mitre?: { tactic: string; technique_id: string; technique_name: string };

  /** Mini-tutorial mostrado antes / disponível durante o caso. */
  theory: {
    summary: string;
    key_points: string[];
    event_ids: Record<string, string>; // ex: {"4625": "Logon falhado"}
  };

  alert: {
    rule_id: string;
    rule_description: string;
    rule_level: number;               // nível Wazuh (0-15)
    severity: Severity;
    ts: string;
    agent: string;
    fields: Record<string, string>;
  };

  events: LogEvent[];
  enrichment: Enrichment[];

  /** Passos do fluxograma, por ordem. */
  steps: {
    severity: { prompt: string; options: Option[] };
    who: TapQuestion;
    when: TapQuestion;
    where: TapQuestion;
    what: { prompt: string; options: Option[] };
    why: { prompt: string; options: Option[] };
    iocs: TapQuestion;                // num FP, answer = [] (não há IOCs)
    decision: { prompt: string; options: Option[] };
  };

  /** Explicação final, mostrada sempre (acerte ou erre). */
  debrief: string;
}
