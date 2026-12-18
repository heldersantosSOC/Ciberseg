#!/usr/bin/env python3
"""Validador de casos do SOC L1 Trainer.

Garante que um caso (gerado à mão ou por IA) é internamente coerente
ANTES de entrar na app. Uso: python validate.py cases/
"""
import json
import sys
from datetime import datetime, timedelta
from pathlib import Path

WINDOW = timedelta(minutes=30)
VALID_EVENT_IDS = {
    "windows_security": {4624, 4625, 4634, 4648, 4672, 4688, 4720, 4723, 4724, 4740, 4767},
    "sysmon": {1, 3, 7, 8, 10, 11, 13, 22},
}
VALID_LOGON_TYPES = {"2", "3", "4", "5", "7", "8", "9", "10", "11"}
VALID_SUBSTATUS = {"0xC000006A", "0xC0000064", "0xC0000072", "0xC0000234",
                   "0xC000006F", "0xC0000070", "0xC0000071", "0xC0000193"}
STEP_POINTS_TOTAL = 100


def ts(s: str) -> datetime:
    return datetime.fromisoformat(s.replace("Z", "+00:00"))


def tappable_values(case: dict) -> set[str]:
    """O que o aluno pode tocar na app: campos VISÍVEIS, timestamps, alerta."""
    vals = {case["alert"]["ts"], case["alert"]["agent"]}
    vals |= set(case["alert"]["fields"].values())
    for e in case["events"]:
        vals.add(e["ts"])
        vals |= {e["fields"][k] for k in e["visible"] if k in e["fields"]}
    return vals


def validate(case: dict, all_ids: dict[str, dict]) -> list[str]:
    err: list[str] = []
    cid = case["id"]
    alert_ts = ts(case["alert"]["ts"])
    taps = tappable_values(case)

    # --- eventos ---
    ids = [e["id"] for e in case["events"]]
    if len(ids) != len(set(ids)):
        err.append("IDs de eventos duplicados")
    prev = None
    for e in case["events"]:
        t = ts(e["ts"])
        if prev and t < prev:
            err.append(f"{e['id']}: eventos fora de ordem cronológica")
        prev = t
        missing = set(e["visible"]) - set(e["fields"])
        if missing:
            err.append(f"{e['id']}: campos visíveis inexistentes {missing}")
        allowed = VALID_EVENT_IDS.get(e["source"])
        if allowed and e.get("event_id") not in allowed:
            err.append(f"{e['id']}: event_id {e.get('event_id')} inválido para {e['source']}")
        lt = e["fields"].get("LogonType")
        if lt is not None and lt not in VALID_LOGON_TYPES:
            err.append(f"{e['id']}: LogonType {lt} inválido")
        ss = e["fields"].get("SubStatus")
        if ss is not None and ss not in VALID_SUBSTATUS:
            err.append(f"{e['id']}: SubStatus {ss} desconhecido")
        if e.get("event_id") == 4624 and e["fields"].get("LogonType") == "10" \
                and e["fields"].get("LogonProcessName") != "User32":
            err.append(f"{e['id']}: 4624 RDP (type 10) deve ter LogonProcessName User32")
        if e["relevant"] and abs(t - alert_ts) > WINDOW:
            err.append(f"{e['id']}: evento relevante fora da janela de ±30 min")

    # --- perguntas de escolha ---
    points = 0
    for name in ("severity", "what", "why", "decision"):
        opts = case["steps"][name]["options"]
        correct = [o for o in opts if o["correct"]]
        if len(correct) != 1:
            err.append(f"steps.{name}: precisa de exatamente 1 opção correta")
            continue
        top = correct[0]["points"]
        points += top
        for o in opts:
            if not o["correct"]:
                if "feedback" not in o:
                    err.append(f"steps.{name}.{o['id']}: opção errada sem feedback")
                if o["points"] >= top:
                    err.append(f"steps.{name}.{o['id']}: opção errada vale >= correta")

    # --- perguntas de tocar ---
    for name in ("who", "when", "where", "iocs"):
        q = case["steps"][name]
        points += q["points"]
        for v in q["answer"]:
            if v not in taps:
                err.append(f"steps.{name}: resposta '{v}' não é tocável (não está em campo visível/alerta)")
        for v in q["tap_feedback"]:
            if v not in taps:
                err.append(f"steps.{name}: feedback para '{v}', valor que não se pode tocar")
            if v in q["answer"]:
                err.append(f"steps.{name}: '{v}' é resposta certa E tem feedback de erro")

    if points != STEP_POINTS_TOTAL:
        err.append(f"pontuação total = {points}, esperado {STEP_POINTS_TOTAL}")

    # --- coerência da decisão ---
    decision = next(o["id"] for o in case["steps"]["decision"]["options"] if o["correct"])
    iocs = case["steps"]["iocs"]["answer"]
    if decision == "escalate_tp" and not iocs:
        err.append("TP sem IOCs")
    if decision == "close_fp" and iocs:
        err.append("FP com IOCs")
    relevant_vals = {v for e in case["events"] if e["relevant"] for v in e["fields"].values()}
    for v in iocs:
        if v not in relevant_vals:
            err.append(f"IOC '{v}' não aparece em nenhum evento relevante")

    # --- enriquecimento ligado ao caso ---
    for en in case["enrichment"]:
        if en["key"] not in taps:
            err.append(f"enrichment '{en['key']}' não corresponde a nenhum valor do caso")

    # --- gémeo ---
    twin = all_ids.get(case["twin_id"])
    if not twin:
        err.append(f"gémeo {case['twin_id']} não encontrado")
    else:
        if twin["twin_id"] != cid:
            err.append("gémeo não aponta de volta")
        if twin["category"] != case["category"]:
            err.append("gémeo de categoria diferente")
        twin_dec = next(o["id"] for o in twin["steps"]["decision"]["options"] if o["correct"])
        if twin_dec == decision:
            err.append("gémeo tem a mesma decisão (devia ser TP<->FP)")

    return err


def main() -> int:
    folder = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent.parent / "data" / "cases")
    cases = {}
    for p in sorted(folder.glob("*.json")):
        c = json.loads(p.read_text(encoding="utf-8"))
        cases[c["id"]] = c
    failed = 0
    for cid, c in cases.items():
        errors = validate(c, cases)
        status = "OK " if not errors else "ERRO"
        print(f"[{status}] {cid} — {c['title']}")
        for e in errors:
            print(f"    - {e}")
        failed += bool(errors)
    print(f"\n{len(cases) - failed}/{len(cases)} casos válidos")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
