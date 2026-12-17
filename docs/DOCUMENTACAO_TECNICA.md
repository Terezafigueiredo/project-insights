# Documentação técnica

## Arquitetura

Aplicação estática, sem build e sem dependências em tempo de execução.

```
Planilha .xlsx ──► xlsx-reader.js ──► sheetsToRows() ──► clean() ──► derive(ref) ──► render()
  (ZIP + XML)       abas → linhas      cabeçalho por       tratamento    regras que      abas, gráficos,
                                       sinônimos           e padronização dependem da    filtros, detalhes
                                                                          data de referência
```

| Arquivo | Responsabilidade |
|---|---|
| `js/xlsx-reader.js` | Localiza o diretório central do ZIP, descompacta cada parte com `DecompressionStream('deflate-raw')` e lê `workbook.xml`, relações, *shared strings* e planilhas com `DOMParser`. Retorna `[{name, rows:[{n, cells}]}]` |
| `js/app.js` | Mapeamento de cabeçalhos, tratamento, cálculo dos indicadores, componentes visuais (barras, barras empilhadas, donut SVG, colunas, tabelas), estado dos filtros, detalhes, CSV e eventos |
| `index.html` | Ao abrir, carrega automaticamente a base fictícia (`?vazio` mostra a tela de importação; `?video` é o modo de gravação, sem carga automática). Tem um botão para baixar a planilha fictícia |
| `js/demo-data.js` | Mesma base fictícia em JS, usada quando a página é aberta por `file://` (onde `fetch` não lê a planilha) |
| `css/styles.css` | Tokens de cor e tipografia, componentes, responsividade, impressão e modo de gravação (`?video`) |

### Tratamento (`clean`)

- espaços múltiplos removidos; valores vazios recebem rótulos explícitos ("Área não informada" etc.);
- datas: serial do Excel (`(n − 25569) × 86 400 000 ms`), `dd/mm/aaaa` ou ISO → `aaaa-mm-dd`;
- percentuais: aceita `65`, `"65%"`, `"65,0"` e `0,65` (formato de porcentagem do Excel) → inteiro 0–100;
- status por expressão regular sem acentos → 5 situações padronizadas;
- IDs repetidos contados e sinalizados, sem descartar linhas.

### Estado e renderização

- `S` guarda dados, filtros (`S.f`), pesquisa, aba, ordenação e página.
- `match(r, except)` aplica filtros; o parâmetro `except` permite calcular as contagens de cada filtro **sem ele mesmo** (contagens por faceta).
- `render()` monta a aba ativa com template strings (todo texto passa por `esc()`), depois `animate()` interpola larguras, alturas, arcos e números **do valor anterior para o novo**, o que dá a transição suave quando um filtro muda.
- As animações usam `requestAnimationFrame` + `performance.now()`, e não transições CSS, para que o vídeo possa ser gravado quadro a quadro com relógio controlado.

### Segurança e privacidade

- CSP: `default-src 'self'; script-src 'self'`, sem scripts inline e sem acesso a outros domínios.
- Processamento 100% local; nada é enviado. Ao fechar a página, os dados somem.
- Conteúdo da planilha sempre escapado antes de entrar no HTML.

### Compatibilidade

Chrome, Edge e Firefox atuais, e Safari 16.4+ (`DecompressionStream`). Testado com Chromium (Playwright) em 1440×1000 e 390×844.

## Validação

`python scripts/validate.py` sobe um servidor local, abre o painel no Chromium e:

1. recalcula os indicadores em Python a partir da planilha e compara com o painel;
2. testa filtro por equipe, filtro combinado (equipe + backlog pelo card), limpar filtros e pesquisa;
3. abre o detalhe de um projeto, ordena a tabela e exporta CSV (confere o nº de linhas);
4. abre em tela de celular e por `file://`;
5. falha se houver erro de console;
6. testa o carregamento automático e o download da planilha;
7. atualiza as capturas em `screenshots/`.

`python scripts/build_assets.py` regenera a capa (`docs/assets/capa.png`, 1280×640, a partir de `docs/assets/cover.html`) e os botões SVG do README.

## Publicação (GitHub Pages)

Repositório público, *Settings → Pages → Deploy from a branch → `main` / `(root)`*. O arquivo `.nojekyll` faz o Pages servir os arquivos como estão. Para a prévia em redes sociais, envie `docs/assets/capa.png` em *Settings → General → Social preview*.

## Vídeo

Pasta `video/`. Remotion não estava disponível no ambiente (sem Node.js), então o mesmo princípio, **vídeo como função do tempo**, foi implementado com HTML + Playwright + FFmpeg.

| Arquivo | Papel |
|---|---|
| `composition.html/.css/.js` | palco 1080×1350 com 7 cenas; `window.seek(t)` desenha o quadro do instante *t*. O dashboard real (`index.html?video`) roda em um iframe e é operado com cliques reais (`element.click()`), rolagem e zoom de câmera |
| `render.py` | instala um relógio falso (`context.clock`), avança 1/30 s por quadro, chama `seek(t)`, captura PNG e envia ao FFmpeg (libx264, CRF 17, yuv420p, perfil High). Depois mixa a trilha (AAC 192 kbps, normalizada a −16 LUFS) e grava `legendas.srt` |
| `music.py` | trilha instrumental original sintetizada com NumPy (pad, arpejo, baixo, batida leve): sem material de terceiros |

```powershell
pip install playwright numpy
python -m playwright install chromium
python video/music.py
python video/render.py
```

Pré-visualização em tempo real: `python -m http.server 8000` e abra <http://localhost:8000/video/composition.html>.
Quadros de revisão: `python video/render.py --stills 5,24,47`.

Saída: `video/output/project-insights-linkedin.mp4` e `video/output/legendas.srt`. Roteiro: [ROTEIRO_DO_VIDEO.md](ROTEIRO_DO_VIDEO.md).
