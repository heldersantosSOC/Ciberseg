import { tr } from "../i18n";

export const categoryLabel = (id: string): string => ({
  auth: tr("Autenticação", "Authentication", "Authentifizierung"),
  phishing: "Phishing",
  malware: tr("Endpoint / malware", "Endpoint / malware", "Endpoint / Malware"),
  web: tr("Aplicações web", "Web applications", "Webanwendungen"),
  lateral: tr("Movimento lateral", "Lateral movement", "Laterale Bewegung"),
} as Record<string, string>)[id] ?? id;

export const providerLabel = (id: string): string => ({
  threat_intel: tr("Threat Intel (simulado)", "Threat Intel (simulated)", "Threat Intel (simuliert)"),
  asset_inventory: tr("Inventário de ativos", "Asset inventory", "Asset-Inventar"),
  identity: tr("Identidade / AD", "Identity / AD", "Identität / AD"),
  helpdesk: "Helpdesk",
} as Record<string, string>)[id] ?? id;

/** Chave do campo "reputação" nos dados de Intel (usada para destacar valores maliciosos). */
export const repKey = () => tr("Reputação", "Reputation", "Reputation");
/** Valores de reputação considerados maus. */
export const BAD_REP = /malic|bösart/i;
