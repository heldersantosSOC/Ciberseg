# Criar conteúdo novo com IA (custo zero)

Os casos já não são JSON fixos. Cada tipo de caso é uma **família**: uma função que gera uma variante diferente a cada seed. Por isso a IA escreve **geradores** e **teoria**, e o motor + testes garantem a coerência.

Use o chat gratuito de qualquer IA (Claude, ChatGPT, Gemini). Anexe sempre:
- `src/lib/types.ts`
- `src/engine/builders.ts`
- `src/engine/families/l1.ts` (como exemplo)

---

## Prompt A — nova família de casos

> És um analista SOC sénior e programador TypeScript. Com base nos ficheiros anexados, escreve **duas famílias gémeas** (uma TP e uma FP) para o nível **{{N}} — {{tema}}**, no mesmo estilo de `l1.ts`.
>
> **Regras:**
> 1. Usa `EventLog`, `decisionQ`, `severityQ`, `tapQ`, `choiceQ`, `fb` e `queriesFor` de `builders.ts`. Se precisares de um tipo de evento novo (ex.: Sysmon 1, proxy, email), acrescenta um método ao `EventLog` com **campos reais** dessa fonte.
> 2. Tudo o que é aleatório vem do `Rng` (nunca uses `Math.random`). Varia os utilizadores, os IPs (só `203.0.113.0/24`, `198.51.100.0/24` e `10.0.0.0/8`), os hosts, as horas, as contagens e a ordem, e mete ruído.
> 3. Respeita o `focus` (`who`/`when`/`where`) para tornar mais difícil o passo em que o aluno falhou.
> 4. Os eventos relevantes ficam a ±30 min do alerta. As respostas de tocar têm de estar em campos **visíveis**.
> 5. Cada opção errada tem um feedback com os valores do caso (`title`, `explanation`, `how_to_check`). Pelo menos uma opção deve ter a "conclusão certa com o raciocínio errado" (vale 0).
> 6. Inclui `hints` (2–3 por pergunta, do vago ao concreto), `keyEvidence`, `queries` e `debrief`.
> 7. Texto em português europeu. Nomes de campos e Event IDs em inglês.
>
> Responde só com o código TypeScript.

## Prompt B — teoria do nível

> Escreve 6–8 `TheoryCard` e 3 `QuizQ` para o nível **{{N}} — {{tema}}**, no formato de `src/content/levels.ts` (anexado). Cada cartão tem: `summary` (1 frase), `concept`, `why` (porque importa ao L1), `example` (log curto e real), `trap` (armadilha comum) e `source` (uma fonte oficial: MITRE ATT&CK, Microsoft Learn, OWASP…). Escreve também os 8 tutoriais "?" (`full` e `short`), um por pergunta. Explicam o **método**, nunca a resposta de um caso.

---

## Depois de gerar

1. Grava a família em `src/engine/families/l{{N}}.ts` e regista-a em `src/engine/index.ts`.
2. Põe a teoria e os tutoriais em `src/content/levels.ts` e marca o nível com `available: true`.
3. Corre os testes. Têm de dar 100% de variantes válidas:
   ```bash
   npm run test:engine
   npx tsc --noEmit
   ```
4. **Revê tu**: resolve 3–4 variantes de cada família na app. Se discordares de uma resposta, pesquisa antes de aceitar.
5. Publica: `npx eas-cli@latest update --branch production -m "nível {{N}}"`.

> `tools/examples/*.json` e `tools/validate.py` são o formato antigo (casos fixos). Ficam só como referência.
