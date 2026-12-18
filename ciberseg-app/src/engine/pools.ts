// Valores fictícios para gerar casos. IPs só em gamas de documentação (RFC 5737) e privadas.
import { tr } from "../i18n";
import type { Rng } from "./rng";

const SURNAMES = ["silva", "tavares", "lopes", "monteiro", "delgado", "fonseca", "gomes", "ramos", "barros", "duarte",
  "pires", "semedo", "andrade", "varela", "moreira", "brito", "cabral", "neves", "correia", "medina"];
const INITIALS = "abcdefgjlmnprstv".split("");

// As chaves ficam em português (são identificadores); deptName() traduz para mostrar.
export const DEPARTMENTS = ["Contabilidade", "Recursos Humanos", "Financeiro", "Comercial", "Logística", "Jurídico", "Marketing"];
export const deptName = (d: string): string => ({
  Contabilidade: tr("Contabilidade", "Accounting", "Buchhaltung"),
  "Recursos Humanos": tr("Recursos Humanos", "Human Resources", "Personalabteilung"),
  Financeiro: tr("Financeiro", "Finance", "Finanzen"),
  Comercial: tr("Comercial", "Sales", "Vertrieb"),
  Logística: tr("Logística", "Logistics", "Logistik"),
  Jurídico: tr("Jurídico", "Legal", "Rechtsabteilung"),
  Marketing: "Marketing",
} as Record<string, string>)[d] ?? d;
const DEPT_CODE: Record<string, string> = {
  Contabilidade: "CONT", "Recursos Humanos": "RH", Financeiro: "FIN", Comercial: "COM", Logística: "LOG", Jurídico: "JUR", Marketing: "MKT",
};

export const SERVERS = [
  { host: "SRV-FILE01", get role() { return tr("Servidor de ficheiros", "File server", "Dateiserver"); } },
  { host: "SRV-APP02", get role() { return tr("Servidor aplicacional (ERP)", "Application server (ERP)", "Anwendungsserver (ERP)"); } },
  { host: "SRV-RDS01", get role() { return tr("Servidor de ambiente de trabalho remoto (RDS)", "Remote Desktop server (RDS)", "Remotedesktop-Server (RDS)"); } },
  { host: "SRV-SQL01", get role() { return tr("Servidor de base de dados", "Database server", "Datenbankserver"); } },
];
export const DCS = ["DC01", "DC02"];

export const ENUM_USERS = ["admin", "administrator", "test", "user", "backup", "scanner", "guest", "support"];
export const ATTACKER_WS = ["WIN-8KQ2H3", "DESKTOP-4F7TQ1", "kali", "WIN-SRV-TEMP", "-"];
export const COUNTRIES_BAD = ["NL", "RU", "SG", "US", "BR", "DE", "VN"];
export const cityName = (c: string): string => ({
  Lisboa: tr("Lisboa", "Lisbon", "Lissabon"),
} as Record<string, string>)[c] ?? c;
export const TRAVEL = [
  { city: "Lisboa", country: "PT" },
  { city: "Praia", country: "CV" },
  { city: "Porto", country: "PT" },
  { city: "Dakar", country: "SN" },
];

export function user(r: Rng, avoid: string[] = []): string {
  for (;;) {
    const u = `${r.pick(INITIALS)}.${r.pick(SURNAMES)}`;
    if (!avoid.includes(u)) return u;
  }
}
export function users(r: Rng, n: number, avoid: string[] = []): string[] {
  const out: string[] = [];
  while (out.length < n) {
    const u = user(r, [...avoid, ...out]);
    out.push(u);
  }
  return out;
}

export function workstation(r: Rng, dept: string): string {
  return `PC-${DEPT_CODE[dept] ?? "GEN"}-${String(r.int(1, 24)).padStart(2, "0")}`;
}

export const extIp = (r: Rng) => `${r.pick(["203.0.113", "198.51.100"])}.${r.int(2, 250)}`;
export const intIp = (r: Rng, subnet = r.int(1, 9)) => `10.0.${subnet}.${r.int(10, 240)}`;
export const svcAccount = (r: Rng) => `svc_${r.pick(["backup", "erp", "reports", "sync", "scan", "print"])}`;
