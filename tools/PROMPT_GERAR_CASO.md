# Prompt para gerar casos novos com IA (custo zero)

Usa este prompt no **chat gratuito** de qualquer IA (Claude, ChatGPT, Gemini).
Anexa também `tools/schema.ts` e um caso existente (ex.: `data/cases/bf-001-tp.json`) como exemplo.

O resultado **nunca** entra na app sem passar pelo validador e pela tua revisão:

```
python tools/validate.py
```

---

## Prompt (copiar a partir daqui)

És um analista SOC sénior a criar material de treino para analistas SOC Level 1.
Gera **DOIS casos gémeos** em JSON, seguindo exatamente o tipo `Case` do `schema.ts` anexado
e o estilo do caso de exemplo anexado.

**Categoria:** {{phishing | malware_hash | powershell | anomalous_login | brute_force}}
**IDs:** `{{xx-003}}` (True Positive) e `{{xx-004}}` (False Positive)

### Regras obrigatórias

1. Os dois casos começam com o **mesmo tipo de alerta** (mesmo `rule_id` e `rule_description`). Um é TP (`escalate_tp`), o outro é FP (`close_fp`). `twin_id` aponta de um para o outro.
2. Usa **apenas** Event IDs e campos reais do Windows Security / Sysmon / Wazuh. Não inventes campos.
   - 4625: `Status` = `0xC000006D` e o motivo vai em `SubStatus`.
   - 4624 RDP: `LogonType` 10 com `LogonProcessName` `User32`.
   - Falhas RDP com NLA: `LogonType` 3.
3. Usa apenas IPs de documentação: `203.0.113.0/24` ou `198.51.100.0/24` para externos, `10.0.0.0/8` para internos. Nunca uses IPs, domínios ou hashes reais.
4. Inclui **pelo menos 1 evento de ruído** (`"relevant": false`), legítimo mas plausível.
5. Em cada evento, `visible` tem os campos úteis **e 1 ou 2 distratores** (campos reais mas irrelevantes).
6. Todos os eventos relevantes ficam dentro de ±30 min do `alert.ts`. Os eventos estão por ordem cronológica.
7. Todas as respostas de `who`, `when`, `where` e `iocs` têm de existir **literalmente** num campo **visível** de um evento, num timestamp de evento ou no alerta.
8. No FP, `iocs.answer` é `[]`.
9. **Cada opção errada tem `feedback`** com:
   - `title`: o erro concreto;
   - `explanation`: porque está errado, usando os valores do caso;
   - `how_to_check`: o que verificar e onde.
   Não uses "sempre/nunca" como regra absoluta.
10. `tap_feedback`: para os 2–3 valores errados mais prováveis de cada pergunta de tocar, explica porque não são a resposta.
11. Pontuação total = 100: `decision` 20, `severity` 10, `who` 10, `when` 10, `where` 10, `what` 15, `why` 15, `iocs` 10.
12. Texto em português europeu. Nomes de campos e Event IDs em inglês, como no Wazuh.
13. Pelo menos 1 opção errada deve ter a **conclusão certa com o raciocínio errado** (ex.: "porque o IP é interno") e valer 0 pontos.

Responde **apenas** com os dois objetos JSON, cada um num bloco de código separado.

---

## Depois de gerar

1. Grava cada bloco em `data/cases/<id>-tp.json` e `data/cases/<id>-fp.json`.
2. Adiciona os nomes dos ficheiros a `data/index.json`.
3. Corre `python tools/validate.py` e corrige todos os erros. Podes colar os erros de volta no chat da IA.
4. **Revê tu o caso**: resolve-o na app. Se não concordares com uma resposta, pesquisa antes de aceitar.
5. Sobe a versão em `sw.js` (`ciberseg-v2`, …) para os telemóveis receberem os casos novos.
