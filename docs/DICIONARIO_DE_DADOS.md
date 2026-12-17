# Dicionário de dados

Arquivo de exemplo: `data/projetos_ficticios.xlsx`, aba **Projetos** (450 linhas). A aba **Sobre** traz o aviso de dados fictícios e a data de referência.

## Como o painel reconhece a planilha

- Todas as abas são lidas. Em cada aba, a primeira linha que contém uma coluna **ID** ou **Projeto** vira o cabeçalho; abas sem esse cabeçalho são ignoradas e aparecem na auditoria da importação.
- Os nomes de coluna são comparados sem acentos e sem diferença entre maiúsculas e minúsculas. Os sinônimos aceitos estão abaixo.
- Uma frase como `Data de referência: dd/mm/aaaa` em qualquer aba sem cabeçalho define a data de referência.
- Colunas ausentes não impedem a importação; os indicadores que dependem delas ficam vazios.

## Campos

| Coluna (sinônimos aceitos) | Tipo | Regras de coerência na base fictícia | Uso no painel |
|---|---|---|---|
| **ID** (identificador, código) | texto `PRJ-0001` | único | pesquisa, detecção de repetições |
| **Projeto** (nome do projeto, nome) | texto | único; nome fictício | listas, pesquisa |
| **Área** (área demandante) | texto (10 valores) | — | filtro, distribuição |
| **Categoria** (tipo, programa) | texto (7 valores) | ~72% segue a especialidade da equipe | filtro, distribuição |
| **Prioridade** | Crítica · Alta · Média · Baixa | — | filtro, gráfico |
| **Status** (situação) | Concluído · Em execução · Pendente · Backlog · Cancelado | — | todos os indicadores |
| **Equipe** (time) | texto (6 equipes) | — | filtro, comparação |
| **Gerente** (gestor, responsável) | texto (16 nomes fictícios) | cada gerente pertence a uma equipe | filtro, distribuição |
| **% de conclusão** (percentual) | inteiro 0–100 (aceita 0,65 ou "65%") | Concluído = 100; Backlog = 0; demais < 100 | barra de progresso |
| **Data de início** | data | vazia em Backlog | linha do tempo |
| **Prazo original** | data | posterior ao início | prorrogação, entregas |
| **Prazo atualizado** | data | ≥ prazo original | prazo vigente, prorrogação |
| **Data de conclusão** | data | só em Concluído; entre início e data de referência | entregas, evolução mensal |
| **Última atualização** | data | ≤ data de referência e ≥ início | alerta de 7 dias |
| **Descrição** | texto | — | detalhe, pesquisa |
| **Último andamento** (andamento, comentário) | texto | coerente com o status | listas, detalhe, pesquisa |

Datas são aceitas como data do Excel (número serial), `dd/mm/aaaa` ou `aaaa-mm-dd`.

## Campos calculados

| Campo | Regra |
|---|---|
| Situação padronizada | ver [INDICADORES.md](INDICADORES.md) |
| Prazo vigente | prazo atualizado ou, se vazio, prazo original |
| Dias de prorrogação | prazo atualizado − prazo original |
| Mês de conclusão | `aaaa-mm` da data de conclusão (somente concluídos) |
| Alertas | Prazo vencido · Atualização há mais de 7 dias · Sem andamento registrado · Prazo prorrogado |
| ID repetido | ID que aparece em mais de uma linha |

## Geração da base

`python scripts/generate_data.py` recria a planilha e `js/demo-data.js` com semente fixa (resultado sempre igual). O script valida as regras de coerência acima com `assert` antes de salvar.
