# lyrasid

Site pessoal do Sidcley Lyra, com cara de caderno: fundo de papel, adesivos e textos escritos à mão pelo próprio site.

Publicado em <https://lyrasid.github.io/lyrasid>.

Feito com [Eleventy](https://www.11ty.dev/), sem framework no navegador. O conteúdo são arquivos Markdown no repositório; o GitHub Actions publica no GitHub Pages a cada commit na `main`.

## Rodar aqui

```bash
npm install
npm start
```

Abre em <http://localhost:8080>. `npm run build` gera o site em `_site/` (não versionado).

## Como o conteúdo é escrito

Três jeitos, todos gravando no mesmo lugar (arquivos `.md` no repositório):

- **Painel** — `/admin/` no site publicado ([Sveltia CMS](https://github.com/sveltia/sveltia-cms), configurado em [config.yml](src/admin/config.yml)). Entra com o GitHub.
- **Edição pelo site** — o próprio site vira editor ([editar.js](src/assets/editar.js)). Pede um token do GitHub, que fica só na aba aberta.
- **Direto no arquivo** — editar o Markdown e commitar.

## Registro de mudanças

O [CHANGELOG.md](CHANGELOG.md) guarda o que mudou no funcionamento e na aparência do site, do mais novo para o mais antigo. **Toda mudança no código ou no visual ganha uma entrada no mesmo commit:** uma linha curta, em linguagem do site (o que muda para quem visita ou edita), sob a data do dia. Se já existe uma entrada daquele dia, entra junto dela.

Cada dia com mudanças é uma versão, com título `## Versão 0.x · DD.MM.AAAA` (por exemplo `## Versão 0.6 · 29.09.2026`): o primeiro dia novo ganha o número seguinte ao último. O site mostra esse arquivo em `/mudancas/`, com cada versão recolhível, e o pé de todas as páginas traz o link "versão 0.x", com o número lido do título mais recente — basta escrever a entrada para a versão do site subir.

Edições de conteúdo (textos, fotos, itens da estante) não entram: o histórico de commits já registra essas.

## Estrutura

| Pasta | O que tem |
|---|---|
| `src/paginas/` | As páginas do menu. O `tipo` no frontmatter escolhe o modelo: seção (padrão), `galeria`, `estante`, `pastas`, `habitos`, `semanas`, `jogos` ou `capsula`. |
| `src/conteudo/` | Os textos. Cada um pertence a uma página; em galerias vira página própria. |
| `src/estante/` | Livros, filmes, séries e jogos, com nota. |
| `src/now/` | Postagens da página Now (`/now/`), uma por arquivo, com data e texto. A mais recente fica em `/now/`; as outras, em `/now/antes/`. |
| `src/midia/` | Imagens e vídeos enviados pelo painel. |
| `src/_includes/` | Os modelos de página (Nunjucks). |
| `src/assets/` | CSS, scripts do site e fontes. |
| `scripts/` | Utilitários de build, fora do site. |

As regras de cada pasta (endereço, modelo, ordem) ficam nos `*.11tydata.js` dela; o resto está em [eleventy.config.js](eleventy.config.js).

## Detalhes que não são óbvios

- **Imagens** são comprimidas na publicação (WebP + JPEG de reserva, três larguras). `src/midia/` não é copiado como está — só vídeos passam direto.
- **Fontes e painel** são servidos pelo próprio site, sem CDN, com versão fixada pelo `package-lock.json`.
- **Identidade visual** segue o brandbook "Caderno de Save": a paleta fica nas variáveis do topo de [estilo.css](src/assets/estilo.css). Não use preto ou branco puros, use `--tinta` e `--papel`. Azul só aparece na pauta, e a VT323 (`--f-sis`) fica para o que é interface. O favicon sai de [scripts/favicon.html](scripts/favicon.html) (instruções no próprio arquivo).
- **Novidades da página inicial** usam a data do commit que criou cada arquivo de `src/conteudo/` e `src/estante/` (`date: "git Created"`). Por isso a publicação baixa o histórico completo (`fetch-depth: 0`).
- **Texturas de papel** (`npm run texturas`) são geradas de fotos de papel de verdade em `scripts/papel/`. Só precisa rodar de novo se as fotos mudarem. Usa o `sharp`.
- **`npm run vendor`** reempacota as bibliotecas do editor visual para `src/assets/vendor/`. Só depois de mexer em [scripts/editor-libs.js](scripts/editor-libs.js).
- **`npm run adicionar`** busca um título em APIs externas (Open Library, TMDB, RAWG) e cria o rascunho de um item da estante em `src/estante/`, com capa, autor e ano já preenchidos — nota, datas e comentário ficam para você completar depois, no painel. Livro não precisa de chave; filme/série/jogo precisam (veja [.env.example](.env.example)). Uso: `npm run adicionar -- livro "Dom Casmurro"` (sem argumentos, pergunta o tipo e o título). No final, pergunta se quer commitar e enviar para o GitHub na hora — sem isso, o arquivo fica só no seu computador.
- **`/secreto/`** é piada interna, não cofre: a senha é conferida no navegador. Nada sigiloso ali.
- **`/habitos/`** lê e grava `dados/habitos.json` direto pela API do GitHub, cifrado com a senha da página (AES-GCM; chave por PBKDF2). Esquecer a senha perde os dados. Commits só em `dados/` não republicam o site.
- **`/semanas/`** monta a grade no navegador (a semana atual depende do dia da visita, não do dia da publicação). Dados em `src/_data/semanas.json` (nascimento, acontecimentos, períodos) e `src/_data/mundo.json` (base de acontecimentos do mundo e do Brasil), os dois editáveis no painel.
- **`/jogos/`** lista a biblioteca da Steam com filtros, busca, ordenação, paginação e uma roleta de sorteio, tudo montado no navegador (`src/assets/jogos.js`). Os dados vêm de `src/_data/jogos.csv` (colunas separadas por `;`, lidas por `src/_data/jogos.js`; a coluna `fonte` diz de onde veio cada duração); não há edição pelo painel, então para atualizar a lista é só editar o CSV.
- **`/capsula-2026/`** junta os JSONs de `src/_data/capsula/` (editáveis no painel, em "Cápsula 2026") com os itens da estante que passaram pelo ano, que viram as lombadas das prateleiras. O texto da carta só vai para a página depois da data de abertura, mas fica legível aqui no repositório, que é público.
- **`/papeis/`** são páginas de teste dos fundos, fora do menu. Dá para apagar depois de escolher.
