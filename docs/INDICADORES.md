# Fórmulas dos indicadores

Todos os indicadores são calculados sobre a **seleção atual**, depois de aplicados os filtros e a pesquisa. Cada linha importada conta uma vez, inclusive linhas com ID repetido (as repetições são mantidas e sinalizadas, como na versão original).

## Definições de base

| Termo | Regra |
|---|---|
| **Situação padronizada** | o texto de *Status* é normalizado (sem acentos e em minúsculas) e classificado: `conclu/finaliz/entregue` → Concluído · `execu/andamento` → Em execução · `pend/aguard/suspen/paralis` → Pendente · `backlog/não inici/planejad` → Backlog · `cancel` → Cancelado · outros valores são mantidos como estão |
| **Ativo** | situação Em execução ou Pendente **e** sem *Data de conclusão* |
| **Prazo vigente** | *Prazo atualizado*; se vazio, *Prazo original* |
| **Data de referência** | data usada para avaliar prazos e atualizações. Padrão: hoje. A base fictícia traz a sua (16/12/2026) na aba *Sobre*. Pode ser alterada no painel |
| **Dias de prorrogação** | `Prazo atualizado − Prazo original` (em dias), quando os dois existem e a diferença é positiva |

## Visão geral

| Indicador | Fórmula |
|---|---|
| Total de projetos | `nº de linhas da seleção` |
| Concluídos / Em execução / Pendentes / Backlog / Cancelados | `nº de linhas com a situação padronizada` · subtítulo: `÷ Total` |
| **Taxa de conclusão** | `Concluídos ÷ (Total − Cancelados) × 100` (ver regra de negócio abaixo) |
| Distribuição por área, categoria, prioridade, gerente | contagem de linhas por valor |
| Comparação de entregas por equipe | contagem por equipe × situação; o rótulo mostra `Concluídos ÷ (projetos da equipe − cancelados)` |
| Pontos de atenção | nº de projetos com pelo menos um alerta de risco (prazo vencido, atualização há mais de 7 dias ou sem andamento) |

### Regra de negócio: taxa de conclusão

**Denominador = projetos da seleção, exceto os cancelados.**

```
Taxa de conclusão = Concluídos ÷ (Total − Cancelados) × 100
Base fictícia:      167 ÷ (450 − 50) = 167 ÷ 400 = 41,75% → exibido 41,8%
```

Justificativa: um projeto cancelado saiu do portfólio por decisão (mudança de prioridade, incorporação a outro projeto, pedido da área). Ele não é uma entrega que ficou pendente. Mantê-lo no denominador reduziria a taxa por decisões de gestão, e não por capacidade de entrega.

Para não haver dúvida na leitura:

- o card mostra o denominador explicitamente (`167 de 400 · exclui 50 cancelados`);
- a dica do card mostra a proporção sobre o total;
- a proporção simples **Concluídos ÷ Total = 167 ÷ 450 = 37,1%** continua visível no subtítulo do card *Concluídos* (“37,1% da seleção”).

Os projetos em backlog **entram** no denominador: fazem parte do portfólio comprometido e ainda não foram entregues. Se a gestão preferir outra base (por exemplo, só projetos iniciados), basta alterar a regra em `viewOverview` e `viewResults` (`js/app.js`).

## Prazos e atenção

| Indicador | Fórmula |
|---|---|
| **Prazos vencidos** | projetos **ativos** com `Prazo vigente < Data de referência` · subtítulo: `÷ projetos ativos` |
| **Prazos prorrogados** | projetos com `Prazo atualizado > Prazo original` · subtítulo: `÷ projetos com os dois prazos` |
| **Média de dias de prorrogação** | `Σ dias de prorrogação ÷ nº de projetos prorrogados` |
| Maior prorrogação | `máx(dias de prorrogação)` |
| Sem atualização recente | projetos ativos com `Data de referência − Última atualização > 7 dias` |
| Sem andamento registrado | projetos ativos sem *Última atualização* ou sem texto de *Último andamento* |
| Prorrogações por faixa | contagem de prorrogados em 1–30, 31–60, 61–90, 91–120 e > 120 dias |
| Dias em atraso (detalhe) | `Data de referência − Prazo vigente`, para projetos com prazo vencido |

## Entregas

| Indicador | Fórmula |
|---|---|
| No prazo vigente | concluídos com `Data de conclusão ≤ Prazo vigente` · base: concluídos com data de conclusão e prazo |
| No prazo original | concluídos com `Data de conclusão ≤ Prazo original` · base: concluídos com data de conclusão e prazo original |
| Após o prazo vigente | `base − no prazo vigente` |
| Sem data de conclusão | concluídos sem *Data de conclusão* (não entram na evolução mensal) |
| **Evolução mensal das entregas** | concluídos agrupados por `aaaa-mm` da *Data de conclusão*; meses sem entrega aparecem com zero; a dica mostra o acumulado |

## Conferência

`scripts/validate.py` recalcula, em Python e direto da planilha, total, situações, taxa de conclusão, prazos vencidos, prorrogados, média de prorrogação, filtros combinados e pesquisa, e compara com os números exibidos no painel. Resultado na base fictícia (referência 16/12/2026):

| Indicador | Valor |
|---|---|
| Total | 450 |
| Concluídos / Em execução / Pendentes / Backlog / Cancelados | 167 / 118 / 48 / 67 / 50 |
| Taxa de conclusão | 41,8% |
| Prazos vencidos | 37 de 166 ativos |
| Prazos prorrogados | 159 |
| Média de prorrogação | 55 dias |

Esses números descrevem apenas a base fictícia.
