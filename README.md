# Ciberseg — Treino prático de triagem SOC L1

PWA (app web instalável no telemóvel) para praticar o fluxo de triagem de um analista SOC Level 1:

1. Priorizar
2. Atribuir
3. Ler o alerta
4. Playbook
5. Investigar
6. Decidir (FP / Dúvida / TP)
7. Documentar (5W + IOCs)

Cada erro é explicado: o que falhou, porquê, e como devias ter verificado.

**Custo: zero.** Não tem servidor, base de dados nem chamadas a IA em tempo de execução.

## Correr localmente

A app precisa de ser servida por HTTP (não abre com duplo clique no ficheiro):

```bash
# na pasta do projeto
python -m http.server 8000
# abrir http://localhost:8000
```

Em alternativa, usa a extensão **Live Server** do VS Code.

### Testar no telemóvel (mesma rede Wi-Fi)

1. Descobre o IP do PC (`ipconfig`, ex.: `192.168.1.20`).
2. Abre `http://192.168.1.20:8000` no telemóvel.

> A instalação como app ("Adicionar ao ecrã inicial") e o modo offline exigem HTTPS, ou seja, o deploy abaixo.

## Publicar grátis (HTTPS)

Qualquer uma destas serve, todas com plano gratuito para sites estáticos:

- **GitHub Pages**: repositório → Settings → Pages → branch `main`.
- **Netlify** ou **Cloudflare Pages**: arrastar a pasta ou ligar ao repositório.

Depois, no telemóvel: abrir o link → menu → **Adicionar ao ecrã inicial**.

## Estrutura

```
index.html               ponto de entrada
manifest.webmanifest     metadados da PWA (nome, ícones)
sw.js                    service worker (offline). Subir VERSION ao mudar ficheiros
css/styles.css           design system (tema escuro, cores da marca)
js/app.js                ecrãs + navegação
js/grade.js              correção determinística + relatório 5W
js/store.js              progresso no próprio telemóvel (localStorage)
data/index.json          lista de casos ativos
data/cases/*.json        casos (sempre em pares TP/FP gémeos)
assets/                  logo (escudo) e ícones
tools/schema.ts          estrutura de um caso
tools/validate.py        validador (corre antes de publicar casos)
tools/PROMPT_GERAR_CASO.md   prompt para gerar casos com IA grátis
```

## Como entra a IA (sem custos)

A IA é usada **só para criar casos, no teu PC**. Nunca é usada dentro da app.

```
Chat gratuito (Claude / ChatGPT / Gemini)
    └─▶ JSON do caso ─▶ tools/validate.py ─▶ revisão humana ─▶ data/cases/ ─▶ deploy
```

Porquê assim:

- **Custo zero.** A app não chama nenhuma API, por isso não há chaves, quotas nem faturas.
- **Fiabilidade.** A IA erra (Event IDs trocados, IOCs que não estão nos logs). O validador apanha isso antes de chegar ao aluno.
- **Offline.** Os casos são ficheiros estáticos e funcionam sem rede.
- **Correção instantânea e consistente.** A mesma resposta dá sempre o mesmo resultado.

## Adicionar casos

Ver `tools/PROMPT_GERAR_CASO.md`.
