import { HtmlBasePlugin } from "@11ty/eleventy";
import { eleventyImageTransformPlugin } from "@11ty/eleventy-img";
import fs from "node:fs";
import crypto from "node:crypto";
import markdownIt from "markdown-it";
import { prepararMarkdown } from "./src/assets/markdown.js";

const md = prepararMarkdown(markdownIt({ linkify: true }));
const porOrdem = (a, b) => (a.data.ordem ?? 999) - (b.data.ordem ?? 999) || a.data.title.localeCompare(b.data.title);
const visiveis = (api, glob) => api.getFilteredByGlob(glob).filter((i) => !i.data.oculto).sort(porOrdem);

export const config = {
  dir: { input: "src" },
  templateFormats: ["md", "njk"],
  markdownTemplateEngine: "njk",
};

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy("src/assets");
  eleventyConfig.addPassthroughCopy("src/admin");
  // vídeos não passam pelo compressor de imagens: são copiados como estão
  eleventyConfig.addPassthroughCopy("src/midia/**/*.{mp4,webm,mov,m4v}");
  // o resto de src/midia não é copiado: o site usa só as versões comprimidas geradas abaixo (em /img).

  // Fontes e painel servidos pelo próprio site (sem Google Fonts nem CDN; versões fixas pelo package-lock).
  const fontes = ["narnoor-latin-400", "narnoor-latin-ext-400", "narnoor-latin-700", "narnoor-latin-ext-700", "schoolbell-latin-400", "vt323-latin-400"];
  eleventyConfig.addPassthroughCopy({
    ...Object.fromEntries(fontes.map((f) => [`node_modules/@fontsource/${f.split("-")[0]}/files/${f}-normal.woff2`, `assets/fontes/${f}-normal.woff2`])),
    "node_modules/@sveltia/cms/dist/sveltia-cms.js": "admin/sveltia-cms.js",
    // conversor de fotos do iPhone (HEIC), baixado pelo painel só quando aparece um HEIC (ver admin/fotos-iphone.js)
    "node_modules/heic-to/dist/csp/heic-to.min.js": "admin/heic-to.js",
  });

  // Prefixo do endereço (/lyrasid/) aplicado em todos os links e imagens do HTML final.
  eleventyConfig.addPlugin(HtmlBasePlugin);

  // Toda <img> do site é comprimida na publicação: WebP + JPEG de reserva, em até 3 larguras.
  // (JPEG em vez do formato original: PNG de foto gerava reservas de 12 MB.)
  // ponytail: reprocessa todas as imagens a cada publicação; guardar cache no GitHub Actions se ficar lento.
  eleventyConfig.addPlugin(eleventyImageTransformPlugin, {
    formats: ["svg", "webp", "jpeg"], // "svg" só vale para SVG de origem: adesivos vetoriais continuam vetoriais
    widths: [600, 1200, 2000],
    svgShortCircuit: true,
    htmlOptions: {
      imgAttributes: { loading: "lazy", decoding: "async", sizes: "(max-width: 768px) 100vw, 60vw" },
    },
  });

  // Endereço completo do site, para a prévia de compartilhamento (Open Graph). Na publicação vem do GitHub Pages.
  eleventyConfig.addGlobalData("urlSite", (process.env.SITE_URL || "https://lyrasid.github.io/lyrasid").replace(/\/$/, ""));

  // Registro de mudanças: o CHANGELOG.md da raiz vira a página /mudancas/, e a versão do
  // rodapé é o número do título mais recente ("## Versão 0.5 · 27.09.2026").
  // Cada "## " abre uma versão, que a página mostra recolhível; o que vem antes é a introdução.
  eleventyConfig.addWatchTarget("CHANGELOG.md");
  eleventyConfig.addGlobalData("mudancas", () => {
    // o painel pode gravar um cabeçalho (--- ... ---) no topo do arquivo: fica fora da página
    const texto = fs.readFileSync("CHANGELOG.md", "utf8").replace(/^---\r?\n(?:[\s\S]*?\r?\n)?---\r?\n/, "");
    const [intro, ...partes] = texto.split(/^## /m);
    const versoes = partes.map((parte) => {
      const quebra = parte.indexOf("\n");
      // na página o título das versões já diz "Versões": cada subtítulo fica só com número e data
      const titulo = (quebra < 0 ? parte : parte.slice(0, quebra)).trim().replace(/^Versão\s+/, "");
      return { titulo, corpo: quebra < 0 ? "" : parte.slice(quebra + 1) };
    });
    return { intro, versoes, versao: texto.match(/^## Versão ([\d.]+)/m)?.[1] ?? "" };
  });

  eleventyConfig.addCollection("paginas", (api) => visiveis(api, "src/paginas/*.md"));
  eleventyConfig.addCollection("textos", (api) => visiveis(api, "src/conteudo/*.md"));
  // do terminado mais recente para o mais antigo, com o que está em andamento na frente
  const agora = Date.now();
  const ordemNaEstante = ({ data }) => +(dataValida(data.data) ?? (dataValida(data.inicio) ? agora : 0));
  eleventyConfig.addCollection("estante", (api) =>
    api
      .getFilteredByGlob("src/estante/*.md")
      .filter((i) => !i.data.oculto)
      .sort((a, b) => ordemNaEstante(b) - ordemNaEstante(a) || a.data.title.localeCompare(b.data.title))
  );

  // caminho do arquivo no repositório, usado pelo modo de edição para salvar
  // Marca de versão no endereço do CSS e do JS. Sem ela, o navegador segura a versão
  // antiga por até 10 minutos depois de publicar (Cache-Control do GitHub Pages) — e se
  // o nome de uma classe mudou nesse meio tempo, a página aparece sem estilo nenhum.
  // O número sai do conteúdo do arquivo: só muda quando o arquivo muda.
  eleventyConfig.addFilter("versao", (caminho) =>
    crypto.createHash("sha1").update(fs.readFileSync("src" + caminho)).digest("hex").slice(0, 8)
  );

  eleventyConfig.addFilter("arquivo", (inputPath) => inputPath.replace(/^\.\//, ""));
  eleventyConfig.addFilter("daPagina", (textos, slug) => textos.filter((t) => t.data.pagina === slug));

  // Agrupa blocos em linhas: "ao lado do bloco anterior" junta até 3 blocos na mesma linha.
  eleventyConfig.addFilter("emLinhas", (blocos) =>
    (blocos || []).reduce((linhas, bloco, indice) => {
      const ultima = linhas.at(-1);
      if (bloco.ao_lado && ultima?.length < 3) ultima.push({ bloco, indice });
      else linhas.push([{ bloco, indice }]);
      return linhas;
    }, [])
  );
  eleventyConfig.addFilter("md", (texto) => md.render(texto || ""));
  // Links digitados no painel: só http(s) e mailto (bloqueia javascript: e afins).
  eleventyConfig.addFilter("urlSegura", (url) => (/^(https?:|mailto:)/i.test(String(url ?? "").trim()) ? url : "#"));
  // Arquivos enviados pelo painel: só caminhos internos (bloqueia javascript: e endereços de fora).
  eleventyConfig.addFilter("arquivoSeguro", (caminho) => {
    const limpo = String(caminho ?? "").trim();
    // só caminho interno: começa com uma barra e não é endereço de outro site (//outro.site)
    return /^\/[^"'<>]*$/.test(limpo) && !limpo.startsWith("//") ? limpo : "";
  });
  eleventyConfig.addFilter("youtubeId", (link) => String(link).match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/)?.[1] ?? link);

  // Primeira imagem de um item: vira a capa na grade de galeria.
  eleventyConfig.addFilter("capa", (item) => item.data.capa || (item.data.blocos || []).find((b) => b.type === "imagem" && b.imagem)?.imagem || "");
  eleventyConfig.addFilter("contarImagens", (item) => (item.data.blocos || []).filter((b) => (b.type === "imagem" && b.imagem) || (b.type === "video" && b.youtube)).length);
  // Item anterior e seguinte dentro da mesma galeria.
  eleventyConfig.addFilter("vizinhos", (itens, slug) => {
    const i = itens.findIndex((t) => t.fileSlug === slug);
    return { anterior: itens[i - 1], proximo: itens[i + 1] };
  });
  eleventyConfig.addFilter("temBloco", (blocos, tipo) => (blocos || []).some((b) => b.type === tipo));
  // Datas do painel (2026-08-14) escritas como 14.08.2026, o formato do caderno. UTC para a data não voltar um dia.
  const formatoData = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  // Data escrita torta no painel não derruba a publicação: o site sai sem a data.
  const dataValida = (valor) => {
    const data = valor ? new Date(valor) : null;
    return data && !Number.isNaN(+data) ? data : null;
  };
  eleventyConfig.addFilter("dataBr", (valor) => {
    const data = dataValida(valor);
    return data ? formatoData.format(data).replaceAll("/", ".") : "";
  });
  eleventyConfig.addFilter("dataIso", (valor) => dataValida(valor)?.toISOString().slice(0, 10) ?? "");

  // Página Now: postagens da mais nova para a mais antiga. Sem data não entra (não dá para ordenar).
  eleventyConfig.addCollection("now", (api) =>
    api
      .getFilteredByGlob("src/now/*.md")
      .filter((i) => !i.data.oculto && dataValida(i.data.data))
      .sort((a, b) => dataValida(b.data.data) - dataValida(a.data.data) || b.fileSlug.localeCompare(a.fileSlug))
  );
  // /now/antes/: todas menos a mais recente (que fica em /now/), agrupadas por ano.
  eleventyConfig.addFilter("antigasPorAno", (posts) =>
    posts.slice(1).reduce((grupos, post) => {
      const ano = String(dataValida(post.data.data).getUTCFullYear());
      if (grupos.at(-1)?.ano === ano) grupos.at(-1).posts.push(post);
      else grupos.push({ ano, posts: [post] });
      return grupos;
    }, [])
  );

  // ---------- filtros das páginas ----------
  // As opções de cada filtro saem do próprio conteúdo: nada de lista fixa aqui.
  // Vão para o HTML separadas por "|", que aguenta valor com espaço ("no céu das plantas").
  const unicos = (lista) => [...new Set(lista.filter(Boolean))];
  const anosEscritos = (valor) => String(valor ?? "").match(/\d{4}/g) ?? [];
  const texto = (item, campo) => String(item.data[campo] ?? "").trim();

  // Um livro ou uma série ocupam vários meses: o período vai de "comecei" a "terminei".
  // Livro, série ou jogo começado e sem fim está em andamento: vai até hoje (o dia da publicação).
  // Nos outros casos, faltando um dos dois, vale só o outro; invertidos, a ordem se corrige sozinha.
  // Mês inteiro dentro de uma pausa fica de fora; mês com algum dia ativo continua contando.
  const periodo = (item) => {
    const pausas = (item.data.pausas || [])
      .map((p) => [dataValida(p.inicio), dataValida(p.fim)])
      .filter(([de, ate]) => de && ate)
      .map(([de, ate]) => (de <= ate ? [de, ate] : [ate, de]));
    const pausado = (passo) => {
      const fimDoMes = new Date(Date.UTC(passo.getUTCFullYear(), passo.getUTCMonth() + 1, 0));
      return pausas.some(([de, ate]) => de <= passo && ate >= fimDoMes);
    };
    return periodoCompleto(item).filter((m) => !pausado(m.passo));
  };
  const periodoCompleto = (item) => {
    const inicio = dataValida(item.data.inicio);
    const fim = dataValida(item.data.data);
    const hoje = new Date();
    const emAndamento = ["livro", "serie", "jogo"].includes(item.data.tipo) && inicio && !fim && inicio < hoje;
    const a = inicio || fim;
    const b = fim || (emAndamento ? hoje : inicio);
    if (!a) return [];
    const [de, ate] = a <= b ? [a, b] : [b, a];
    const meses = [];
    const passo = new Date(Date.UTC(de.getUTCFullYear(), de.getUTCMonth(), 1));
    // ponytail: teto de 600 meses para um ano digitado errado não travar a publicação
    while (passo <= ate && meses.length < 600) {
      meses.push({ ano: String(passo.getUTCFullYear()), mes: MESES[passo.getUTCMonth()], passo: new Date(passo) });
      passo.setUTCMonth(passo.getUTCMonth() + 1);
    }
    return meses;
  };

  // página marcada com mais_recentes_primeiro (trajetória): pelo ano em que o item terminou e, no
  // empate, pelo ano em que começou. Item sem ano vai para o fim; o resto do empate segue a ordem.
  eleventyConfig.addFilter("maisRecentes", (itens) => {
    const anos = (item) => anosEscritos(item.data.ano).map(Number);
    const fim = (item) => Math.max(0, ...anos(item));
    const comeco = (item) => Math.min(...anos(item), 9999);
    return [...itens].sort((a, b) => fim(b) - fim(a) || comeco(b) - comeco(a));
  });
  // ano escrito à mão (divulgação científica, fotografias): aceita "2024" e "2023–2026"
  eleventyConfig.addFilter("anosDoItem", (item) => anosEscritos(item.data.ano).join("|"));
  eleventyConfig.addFilter("opcoesAno", (itens) => unicos(itens.flatMap((i) => anosEscritos(i.data.ano))).sort().reverse());
  // campo de lista fixa: tipo de comida, tipo de planta
  eleventyConfig.addFilter("campoDoItem", texto);
  eleventyConfig.addFilter("opcoesCampo", (itens, campo) => unicos(itens.map((i) => texto(i, campo))).sort((a, b) => a.localeCompare(b, "pt-BR")));
  // categoria criada no painel (_data/categorias.json): segue a ordem de lá, só as que têm item
  eleventyConfig.addFilter("opcoesCategoria", (itens, lista) => {
    const presentes = new Set(itens.map((i) => texto(i, "categoria")));
    return (lista || []).map((c) => c.nome).filter((nome) => presentes.has(nome));
  });
  // área da categoria (trajetória: estudos, trabalho): o item herda a do seu tipo, sem campo próprio
  const areaDe = (item, lista) => (lista || []).find((c) => c.nome === texto(item, "categoria"))?.area ?? "";
  eleventyConfig.addFilter("areaDoItem", areaDe);
  eleventyConfig.addFilter("opcoesArea", (itens, lista) => {
    const presentes = new Set(itens.map((i) => areaDe(i, lista)));
    return unicos((lista || []).map((c) => c.area)).filter((area) => presentes.has(area));
  });
  // estante: todo ano e todo mês que o item atravessou
  eleventyConfig.addFilter("anosDoPeriodo", (item) => unicos(periodo(item).map((m) => m.ano)).join("|"));
  // O mês anda junto do ano a que pertence: "2026-janeiro". Separados, o filtro deixava
  // escolher um mês de um ano e um ano de outro, e mostrava item que não era de nenhum dos dois.
  eleventyConfig.addFilter("mesesDoPeriodo", (item) => unicos(periodo(item).map((m) => m.ano + "-" + m.mes)).join("|"));
  eleventyConfig.addFilter("opcoesAnoPeriodo", (itens) => unicos(itens.flatMap((i) => periodo(i).map((m) => m.ano))).sort().reverse());
  eleventyConfig.addFilter("opcoesMesPeriodo", (itens) => {
    const presentes = unicos(itens.flatMap((i) => periodo(i).map((m) => m.ano + "-" + m.mes)));
    return presentes
      .sort((a, b) => b.split("-")[0].localeCompare(a.split("-")[0]) || MESES.indexOf(a.split("-")[1]) - MESES.indexOf(b.split("-")[1]))
      .map((par) => ({ valor: par, rotulo: par.split("-")[1], ano: par.split("-")[0] }));
  });
  eleventyConfig.addFilter("algumComBloco", (itens, tipo) => itens.some((i) => (i.data.blocos || []).some((b) => b.type === tipo)));
  // Nota de 0 a 5 em estrelas cheias e vazias.
  eleventyConfig.addFilter("estrelas", (nota) => "★".repeat(Math.round(nota || 0)) + "☆".repeat(Math.max(0, 5 - Math.round(nota || 0))));

  // Endereço de um texto: página própria (galeria) ou página da seção + #subtítulo.
  // Vazio se o texto ou a página estiverem ocultos.
  const linkDoTexto = (slug, textos, paginas) => {
    const texto = textos.find((t) => t.fileSlug === slug);
    if (!texto) return "";
    if (texto.url) return texto.url;
    const pagina = paginas.find((p) => p.fileSlug === texto.data.pagina);
    return pagina ? pagina.url + "#" + slug : "";
  };
  eleventyConfig.addFilter("linkDoTexto", linkDoTexto);

  // C:\LYRASID\FOTOGRAFIAS\PRAIA\ abaixo do título: cada pasta do endereço vira um link para ela.
  eleventyConfig.addFilter("caminho", (url) => {
    const partes = String(url ?? "").split("/").filter(Boolean);
    return partes.map((p, i) => ({ nome: decodeURIComponent(p).toUpperCase(), url: "/" + partes.slice(0, i + 1).join("/") + "/" }));
  });

  // ---------- página inicial ----------
  const paginaDaEstante = (paginas) => paginas.find((p) => p.data.tipo === "estante");
  // Quantos itens cada pasta guarda: a estante conta os dela, as outras páginas contam os textos.
  eleventyConfig.addFilter("itensDaPagina", (pagina, textos, estante) =>
    pagina.data.tipo === "estante" ? estante.length : textos.filter((t) => t.data.pagina === pagina.fileSlug).length
  );
  // novidades.txt: o que entrou por último no caderno. A data é a do commit que criou o arquivo
  // (date: "git Created" nos arquivos de dados de src/conteudo e src/estante).
  eleventyConfig.addFilter("novidades", (textos, estante, paginas, quantas) => {
    const naEstante = paginaDaEstante(paginas);
    const itens = textos.flatMap((t) => {
      const url = linkDoTexto(t.fileSlug, textos, paginas);
      const pagina = paginas.find((p) => p.fileSlug === t.data.pagina);
      return url && pagina ? [{ data: t.date, titulo: t.data.title, url, secao: pagina.data.title }] : [];
    });
    if (naEstante) itens.push(...estante.map((i) => ({ data: i.date, titulo: i.data.title, url: naEstante.url + "#" + i.fileSlug, secao: naEstante.data.title })));
    return itens.sort((a, b) => b.data - a.data).slice(0, quantas);
  });
  // "Estou fazendo agora → lendo A odisseia": o item da estante começado e ainda não terminado.
  // Sem nenhum em andamento, o último terminado, no passado ("→ vi Magnum").
  const VERBOS = {
    livro: ["lendo", "li"], filme: ["vendo", "vi"], serie: ["vendo", "vi"], jogo: ["jogando", "joguei"],
    musica: ["ouvindo", "ouvi"], podcast: ["ouvindo", "ouvi"], internet: ["vendo", "vi"],
  };
  eleventyConfig.addFilter("emAndamento", (estante, paginas) => {
    const naEstante = paginaDaEstante(paginas);
    if (!naEstante) return null;
    const ms = (v) => +(dataValida(v) ?? 0);
    const recente = (itens, campo) => itens.sort((a, b) => ms(b.data[campo]) - ms(a.data[campo]) || ms(b.data.inicio) - ms(a.data.inicio))[0];
    const andamento = recente(estante.filter((i) => dataValida(i.data.inicio) && !dataValida(i.data.data)), "inicio");
    const item = andamento ?? recente(estante.filter((i) => dataValida(i.data.data)), "data");
    if (!item) return null;
    const [agora, passado] = VERBOS[item.data.tipo] ?? ["com", "com"];
    return { verbo: andamento ? agora : passado, titulo: item.data.title, url: naEstante.url + "#" + item.fileSlug };
  });

  // ---------- cápsula do ano (_data/capsula/) ----------
  // os meses são arquivos 01-janeiro.json, 02-fevereiro.json...: a ordem é a do nome
  eleventyConfig.addFilter("porChave", (objeto) => Object.keys(objeto ?? {}).sort().map((chave) => objeto[chave]));
  eleventyConfig.addFilter("maiorPorcentagem", (lista) => Math.max(1, ...(lista || []).map((m) => m.porcentagem || 0)));
  eleventyConfig.addFilter("contarFeitas", (lista) => (lista || []).filter((c) => c.feita).length);
  eleventyConfig.addFilter("placar", (lista) => {
    const apostas = (lista || []).filter((a) => a.texto);
    const quantas = (r) => apostas.filter((a) => a.resultado === r).length;
    const acertei = quantas("acertei"), errei = quantas("errei");
    return { total: apostas.length, acertei, errei, aberta: apostas.length - acertei - errei };
  });
  eleventyConfig.addFilter("jaPassou", (valor) => dataValida(valor) !== null && dataValida(valor) <= new Date());
  eleventyConfig.addFilter("spotifyId", (link) => String(link ?? "").match(/playlist\/(\w+)/)?.[1] ?? "");
  // itens da estante que passaram por aquele ano, na ordem em que foram começados
  eleventyConfig.addFilter("doAno", (estante, ano) => {
    const quando = (i) => +(dataValida(i.data.inicio) || dataValida(i.data.data) || 0);
    return estante.filter((i) => periodoCompleto(i).some((m) => m.ano === String(ano))).sort((a, b) => quando(a) - quando(b));
  });
  // duas prateleiras, um grupo por tipo; a lombada acompanha o tamanho do título
  const LOMBADAS = ["#2a7590", "#6e2437", "#243b53", "#7a2f1d", "#4f5a2b", "#8a5a00", "#1f5a54", "#4a3a78"];
  const TIPOS = [
    [["livro", "livros"], ["filme", "filmes"], ["musica", "músicas"], ["podcast", "podcasts"], ["internet", "internet"]],
    [["serie", "séries"], ["jogo", "jogos"]],
  ];
  eleventyConfig.addFilter("prateleiras", (itens) => {
    let n = 0;
    return TIPOS.map((tipos) => ({
      grupos: tipos
        .map(([tipo, nome]) => ({
          nome,
          itens: itens
            .filter((i) => i.data.tipo === tipo)
            .map((item) => ({ item, primeiro: n === 0, cor: LOMBADAS[n++ % LOMBADAS.length], altura: Math.min(236, Math.max(166, 62 + item.data.title.length * 9)) })),
        }))
        .filter((g) => g.itens.length),
    })).filter((p) => p.grupos.length);
  });

  // Busca só por título e página: um JSON pequeno embutido, sem biblioteca.
  eleventyConfig.addFilter("indiceBusca", (textos, paginas, estante) => {
    const paginaEstante = paginas.find((p) => p.data.tipo === "estante");
    const daEstante = (paginaEstante ? estante ?? [] : []).map((i) => ({
      titulo: i.data.title,
      secao: paginaEstante.data.title,
      url: eleventyConfig.getFilter("url")(paginaEstante.url + "#" + i.fileSlug),
    }));
    const indice = daEstante.concat(textos.flatMap((t) => {
      const url = linkDoTexto(t.fileSlug, textos, paginas);
      const pagina = paginas.find((p) => p.fileSlug === t.data.pagina);
      if (!url || !pagina) return [];
      return [{ titulo: t.data.title, secao: pagina.data.title, url: eleventyConfig.getFilter("url")(url) }];
    }));
    return JSON.stringify(indice).replaceAll("<", "\\u003c");
  });
}
