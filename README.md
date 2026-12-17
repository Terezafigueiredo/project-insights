<p align="right"><b>Português</b> · <a href="README.en.md">English</a></p>

<p align="center"><img src="docs/assets/capa.png" alt="Project Insights — Dashboard Executivo de Projetos" width="100%"></p>

<p align="center">
  <a href="https://terezafigueiredo.github.io/project-insights/"><img src="docs/assets/botao-demo.svg" alt="Ver demonstração" height="48"></a>
  &nbsp;
  <a href="https://github.com/Terezafigueiredo/project-insights/raw/main/data/projetos_ficticios.xlsx"><img src="docs/assets/botao-planilha.svg" alt="Baixar planilha fictícia" height="48"></a>
</p>

# Project Insights — Dashboard Executivo de Projetos

Painel executivo para acompanhar um portfólio com centenas de projetos de tecnologia a partir de uma planilha **.xlsx**: status, entregas, prazos, prorrogações e comparação entre equipes, com filtros integrados e detalhamento de cada projeto.

> **Dados fictícios para fins demonstrativos.** Projetos, equipes e gerentes foram gerados por script e não representam pessoas ou organizações reais.

## O case

Recebi uma demanda de última hora: apresentar à gestão, antes do recesso institucional, uma visão executiva de um portfólio com **mais de 400 projetos de tecnologia**. Já existia um portal de dados completo; faltava uma visão **resumida, objetiva e interativa** para a conversa de gestão.

**Minha participação:**

- definição dos indicadores junto à gestora;
- análise dos campos da base e seleção do que importa para decisão;
- tratamento dos dados (datas, status, percentuais e duplicidades);
- desenvolvimento da solução, uma página HTML que roda no navegador, sem servidor e sem instalação.

Este repositório é a **versão de portfólio**: reconstruída de forma independente, com base 100% sintética e melhorias visuais e analíticas. O que veio da versão original e o que foi acrescentado está em [docs/AUDITORIA_E_MELHORIAS.md](docs/AUDITORIA_E_MELHORIAS.md).

## Funcionalidades

| Recurso | Detalhe |
|---|---|
| **Importação XLSX local** | leitor próprio (ZIP + XML) com `DecompressionStream`; os dados não saem do navegador |
| **Indicadores executivos** | total, concluídos, em execução, pendentes, backlog, cancelados e taxa de conclusão |
| **Distribuições** | por área, gerente, equipe, categoria e prioridade |
| **Comparação entre equipes** | barras empilhadas por situação e tabela comparativa |
| **Prazos** | vencidos, prorrogados, média e maior prorrogação, faixas de prorrogação |
| **Entregas** | evolução mensal, entregas no prazo vigente e no prazo original |
| **Filtros integrados** | 8 filtros + pesquisa; clicar em gráficos e cards também filtra |
| **Detalhamento** | painel lateral com linha do tempo, alertas, descrição e último andamento |
| **Saídas** | exportação CSV da seleção e impressão / PDF |
| **Auditoria da importação** | linhas lidas, IDs distintos, linhas sem ID, repetições e abas ignoradas |

<p align="center">
  <img src="screenshots/03-equipes.png" alt="Comparação entre equipes" width="49%">
  <img src="screenshots/04-prazos-e-atencao.png" alt="Prazos e atenção" width="49%">
</p>
<p align="center">
  <img src="screenshots/06-detalhe-projeto.png" alt="Detalhe do projeto" width="49%">
  <img src="screenshots/05-entregas.png" alt="Entregas" width="49%">
</p>

## Indicadores

As fórmulas estão em [docs/INDICADORES.md](docs/INDICADORES.md). Destaque para a **taxa de conclusão**:

```
Taxa de conclusão = Concluídos ÷ (Total − Cancelados)
Base fictícia:      167 ÷ (450 − 50) = 41,8%
```

Projetos cancelados saem do denominador porque foram retirados do portfólio por decisão, e não ficaram sem entrega. O card mostra o denominador ("167 de 400 · exclui 50 cancelados"), e a proporção simples sobre o total (37,1%) continua visível no card *Concluídos*.

## Como executar

A demonstração publicada abre direto com a base fictícia. Localmente:

```powershell
python -m http.server 8000
```

Acesse <http://localhost:8000>. Também funciona abrindo o `index.html` direto no navegador. Para ver a tela de importação vazia, use `?vazio` no endereço. Formato esperado da planilha: [docs/DICIONARIO_DE_DADOS.md](docs/DICIONARIO_DE_DADOS.md).

## Vídeo de demonstração

[`video/output/project-insights-linkedin.mp4`](video/output/project-insights-linkedin.mp4): 1080×1350 (4:5), 30 fps, 60 s, legendas incorporadas e trilha original. É gerado por código: composição HTML capturada quadro a quadro com Playwright e codificada com FFmpeg ([detalhes](docs/DOCUMENTACAO_TECNICA.md#vídeo)).

## Estrutura

```
index.html                    página do dashboard (GitHub Pages)
css/styles.css                identidade visual
js/xlsx-reader.js             leitor XLSX sem dependências
js/app.js                     tratamento, indicadores, gráficos, filtros e detalhes
js/demo-data.js               base fictícia em JS (uso offline)
data/projetos_ficticios.xlsx  planilha fictícia com 450 projetos
scripts/                      gerador da base, validação e recursos visuais
screenshots/                  capturas de tela
video/                        código-fonte do vídeo e vídeo final
docs/                         documentação técnica, indicadores, dicionário, auditoria, roteiro
```

## Tecnologias

HTML, CSS e JavaScript puros, sem frameworks nem bibliotecas externas, com Content Security Policy restritiva · Python (openpyxl, NumPy) · Playwright · FFmpeg.

## Validação

```powershell
pip install playwright openpyxl numpy
python -m playwright install chromium
python scripts/validate.py
```

O script recalcula os indicadores em Python, direto da planilha, e compara com o painel. Também testa filtros, pesquisa, limpeza, exportação CSV, download da planilha, carregamento automático, tela de celular e uso offline.

## Documentação

- [Documentação técnica](docs/DOCUMENTACAO_TECNICA.md)
- [Fórmulas dos indicadores](docs/INDICADORES.md)
- [Dicionário de dados](docs/DICIONARIO_DE_DADOS.md)
- [Auditoria e melhorias](docs/AUDITORIA_E_MELHORIAS.md)
- [Roteiro do vídeo](docs/ROTEIRO_DO_VIDEO.md)

---

**Tereza Figueiredo** · Data Analytics | Automation | Software Development · [github.com/Terezafigueiredo](https://github.com/Terezafigueiredo)
