# Auditoria da versão original e melhorias da versão de portfólio

## 1. Escopo e cuidados

A versão original (um único arquivo HTML de uso interno) foi analisada **somente para levantar funcionalidades, tecnologias e regras de negócio**. Ela foi preservada sem alterações e **não faz parte deste repositório**. Nenhum dado real foi usado: a planilha real não foi aberta nem reproduzida, nem mesmo desfocada no vídeo.

### Informações sensíveis encontradas e removidas

Por segurança, os itens abaixo são descritos apenas por categoria, sem reproduzir o conteúdo:

| Categoria | Situação na versão de portfólio |
|---|---|
| Siglas e hierarquia institucionais no cabeçalho | removidas; marca neutra *Project Insights* |
| Nomes de colunas do sistema de origem (esquema interno) | substituídos por nomes genéricos em português; o leitor não reconhece os nomes internos |
| Instruções de download ligadas ao ambiente onde o arquivo foi produzido | removidas |
| Mecanismo de cópia com dados incorporados ao HTML (snapshot JSON) | não reproduzido; a versão de portfólio não embute dados reais no código |
| Dados incorporados | o arquivo analisado não trazia registros incorporados (apenas o marcador); a base de exemplo agora é 100% sintética |
| URLs privadas, e-mails, nomes de pessoas | nenhum encontrado no código; nomes da base fictícia são gerados |
| Metadados | a planilha fictícia tem autor e título genéricos |

## 2. O que a versão original fazia

**Tecnologias:** HTML, CSS e JavaScript puros em um único arquivo; Content Security Policy restritiva (sem rede); leitura de XLSX sem bibliotecas, lendo o diretório central do ZIP e descompactando com `DecompressionStream('deflate-raw')`; `DOMParser` para os XMLs; `showSaveFilePicker` com alternativa de download.

**Funcionalidades:**

1. Importação de `.xlsx` com várias abas, detecção da linha de cabeçalho, *shared strings* e rastreio da origem de cada linha (aba + linha).
2. Auditoria da importação: linhas, IDs distintos, linhas sem ID, repetições mantidas, nº de equipes e resumo por aba.
3. Normalização de datas (serial do Excel, `dd/mm/aaaa`, ISO) e de nomes de equipe.
4. Quatro abas: Visão geral, Por equipe, Resultados, Pontos de atenção.
5. Indicadores: projetos, concluídos, em execução, pendentes, backlog, cancelados, com % da seleção.
6. Gráficos de barras por equipe (clique filtra a equipe), por situação e por mês de conclusão.
7. Resultados: concluídos no prazo, após o prazo e sem término real.
8. Pontos de atenção: impedimento informado, prazo vencido, sem comentário datado e comentário há mais de 7 dias, válidos para projetos em execução ou pendentes sem término.
9. Pesquisa e 10 filtros combináveis, com botão Limpar e resumo dos filtros aplicados.
10. Lista agrupada por equipe, com detalhes expansíveis, barra de progresso e notas (descrição / último andamento).
11. Expandir todos / recolher; impressão / PDF com CSS de impressão.
12. Exemplo fictício embutido com 4 projetos.
13. Cópia do painel com dados incorporados para compartilhamento interno, com IDs substituídos por sequenciais e aviso de confidencialidade.

## 3. Original × portfólio

| Funcionalidade | Original | Portfólio |
|---|:-:|---|
| Importação XLSX local sem bibliotecas | ✔ | ✔ leitor isolado em `js/xlsx-reader.js`, também com *inline strings*, booleanos e células sem referência |
| Detecção de cabeçalho em várias abas + auditoria | ✔ | ✔ cabeçalho por sinônimos; abas ignoradas aparecem na auditoria |
| Origem de cada linha (aba · linha) | ✔ | ✔ no painel de detalhes |
| Repetições de ID mantidas e sinalizadas | ✔ | ✔ |
| Normalização de datas | ✔ | ✔ |
| Total, concluídos, execução, pendentes, backlog, cancelados | ✔ | ✔ com contagem animada; o card filtra a situação |
| Barras por equipe clicáveis | ✔ | ✔ evoluiu para barras empilhadas por situação |
| Concluídos no prazo / após / sem data | ✔ | ✔ e também **no prazo original** |
| Conclusões por mês | ✔ | ✔ como colunas contínuas com acumulado |
| Pontos de atenção (prazo vencido, comentário > 7 dias, sem comentário) | ✔ | ✔ “impedimento informado” saiu porque a base de portfólio não tem esse campo |
| Pesquisa + filtros combináveis + Limpar | ✔ | ✔ 8 filtros, com contagem por opção, chips removíveis e filtro por clique em gráficos |
| Lista por equipe com expansão, expandir/recolher | ✔ | ✔ grupos recolhíveis + painel lateral de detalhes |
| Impressão / PDF | ✔ | ✔ |
| Exemplo fictício | ✔ (4 linhas) | ✔ 450 projetos, via a própria planilha `.xlsx` |
| Cópia HTML com dados incorporados | ✔ | ✘ substituída por **exportação CSV da seleção**, para não incentivar dados embutidos em arquivo publicável |

## 4. Melhorias exclusivas da versão de portfólio

- **Taxa de conclusão** (`concluídos ÷ (total − cancelados)`).
- **Distribuição por área, gerente, categoria e prioridade.**
- **Comparação entre equipes**: barras empilhadas por situação e tabela com taxa, vencidos, prorrogados e média de prorrogação.
- **Prazo original × prazo atualizado**: prazos prorrogados, média e maior prorrogação, faixas de prorrogação, dias em atraso.
- **Data de referência editável**, que recalcula os alertas.
- **Status padronizados** (variações de texto viram 5 situações; o valor original aparece no detalhe).
- **Filtros com contagens** e opções sem resultado desabilitadas.
- **Cross-filter**: clicar em barras, colunas, donut, cards ou linhas da tabela aplica o filtro.
- **Painel de detalhes** com linha do tempo (início → prazo original → prazo atualizado → conclusão).
- **Lista de projetos** ordenável e paginada.
- **Exportação CSV** (separador `;`, UTF-8 com BOM, compatível com Excel em português).
- **Identidade visual** própria, microinterações e animações (respeita `prefers-reduced-motion`).
- **Responsivo** (desktop, tablet, celular) e **modo offline** (`file://`).
- **Validação automatizada** com conferência independente dos cálculos.
