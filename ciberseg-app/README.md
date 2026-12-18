# Ciberseg — Treino SOC L1 (React Native / Expo)

App para praticar a triagem de alertas de um analista SOC Level 1, organizada por **níveis**. Segue este fluxo:

1. Priorizar
2. Atribuir
3. Ler o alerta
4. Playbook
5. Investigar (logs + Intel)
6. Decidir (FP, dúvida ou TP)
7. Documentar (5W + IOCs)

Cada erro é explicado: o que falhou, porquê e como verificar.

- **Stack:** Expo SDK 58, TypeScript, Expo Router.
- **Sem servidor:** os casos são gerados no próprio telemóvel e o progresso fica lá (AsyncStorage).
- **Atualizações:** chegam por EAS Update (Definições → Procurar atualizações).
- **Pacote:** `com.ciberseg.soctrainer`. Não pode mudar depois do primeiro APK.

## Como funciona o treino

- **Perfil:** na primeira entrada, o aluno escolhe um nome e um avatar. Não há login.
- **Níveis:** cada nível tem 4–6 famílias de casos, com TPs e FPs misturados. O nível seguinte desbloqueia quando **todas** as famílias do nível estão dominadas (≥80 pontos **e** decisão certa).
- **Variantes:** cada caso é gerado a partir de uma seed (`família~seed[~foco]`). Depois de fechar um caso, a família recebe uma **variante nova**, por isso o aluno nunca repete o mesmo caso. Se falhou, a variante insiste no passo mais fraco (`foco`).
- **Briefing e teoria:** o briefing é o "resumo dos resumos" em cartões, com perguntas rápidas e opção de saltar; abre automaticamente da primeira vez. A teoria é a versão completa dos mesmos cartões.
- **Ajudas:**
  - **"?"** é um tutorial do *método*, grátis. Vai diminuindo com os níveis (completo → curto → nenhum).
  - **Pista** é específica do caso e custa 25% dos pontos do passo.
- **Walkthrough:** depois de cada caso, a app mostra:
  - a correção passo a passo, com o link para o cartão de teoria certo;
  - a linha temporal do ataque;
  - a evidência-chave que o aluno não examinou;
  - as queries equivalentes em Wazuh, Splunk e KQL;
  - o relatório 5W.
- **Métricas:** TP detetados, FP bem fechados, **FN (ataques perdidos)**, FP escalados, dúvidas, pistas e ajudas.

## 1. Correr em desenvolvimento

```bash
npm install
npx expo start
```

**Expo Go (iPhone ou Android):** leia o QR code. O PC e o telemóvel têm de estar na mesma rede Wi-Fi; se não estiverem, use `npx expo start --tunnel`.

## 2. Configurar o EAS (uma vez)

```bash
npx eas-cli@latest login
npx eas-cli@latest init                 # escreve o projectId no app.json
npx eas-cli@latest update:configure     # escreve updates.url no app.json
```

## 3. Gerar o APK (Android)

```bash
npx eas-cli@latest build -p android --profile preview
```

O EAS dá um link para descarregar o `.apk`. Quando perguntar se quer gerar uma keystore, responda Yes. O perfil `preview` usa o canal `production`, o mesmo canal dos updates.

> Só precisa de um APK novo se mudar algo **nativo**: bibliotecas nativas novas, a versão do SDK ou a `version` no `app.json`.

## 4. Publicar atualizações

```bash
npm run test:engine        # 500 variantes por família, todas têm de ser válidas
npx tsc --noEmit
npx eas-cli@latest update --branch production -m "o que mudou"
```

No telemóvel: **Definições → Procurar atualizações → Reiniciar e aplicar**.

## Adicionar conteúdo

Ver `tools/PROMPT_GERAR_CASO.md`. Em resumo:

1. A IA escreve uma família nova (gerador TypeScript) e a teoria do nível.
2. Corre os testes.
3. Revê tu, resolvendo algumas variantes.
4. Corre `eas update`.

## Onde ficam os dados

| Dados | Onde | Notas |
|---|---|---|
| Casos | Gerados no telemóvel a partir de `src/engine/families/*` | Atualizados via EAS Update |
| Teoria, briefing, tutoriais | `src/content/levels.ts` | Atualizados via EAS Update |
| Perfil, progresso, tema | AsyncStorage, no telemóvel | Perde-se ao desinstalar. Use **Definições → Exportar progresso** para fazer backup |

## Estrutura

```
src/app/
  onboarding.tsx           criar/editar perfil (nome + avatar)
  (tabs)/index.tsx         Início: nível atual + mapa de níveis
  (tabs)/review.tsx        matriz de decisões, erros frequentes, por dominar
  (tabs)/guide.tsx         fluxo, teoria por nível, referência
  (tabs)/settings.tsx      perfil · aparência · atualizações · dados · Sobre
  level/[n]/index.tsx      fila de alertas do nível
  level/[n]/briefing.tsx   briefing (cartões + teste rápido, pode saltar)
  theory/[n].tsx           teoria completa
  case/[cid]/index.tsx     atribuir + investigar (Alerta, Playbook, Logs, Intel) + "?"
  case/[cid]/questions.tsx decidir + documentar, com "?" e pistas
  result/[cid].tsx         walkthrough pós-incidente
src/engine/                motor de variantes: rng, pools, builders, families/l1.ts, validação
src/content/levels.ts      níveis, cartões de teoria, quizzes, tutoriais
src/lib/                   grade.ts (correção) · store.tsx (estado) · types.ts
src/components/            ui.tsx · soc.tsx · Avatar.tsx
tools/                     test-engine.ts · PROMPT_GERAR_CASO.md
```

## Custos

| O quê | Custo |
|---|---|
| Expo, Expo Go, EAS Update | Grátis no plano Free (até 1 000 utilizadores ativos por mês) |
| EAS Build | Grátis no plano Free (30 builds por mês) |
| App instalada de vez no iPhone (sem Expo Go) | Exige a conta Apple Developer ($99/ano) |

---

Desenvolvido por **Hélder Santos, Nelson Sousa e Rania Fortes** — Ciberseg.
