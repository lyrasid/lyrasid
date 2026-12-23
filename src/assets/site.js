const html = document.documentElement;
const celular = matchMedia("(max-width: 768px)");

// modo de edição: liga com ?editar no endereço, fica ligado até clicar em "Sair"
if (new URLSearchParams(location.search).has("editar")) localStorage.setItem("editar", "1");
if (localStorage.getItem("editar") === "1") import(new URL("editar.js", document.currentScript.src));

// barra lateral: fechada por padrão, lembra a escolha (só no desktop)
const botao = document.querySelector(".alternar");
const sincronizar = () => botao.setAttribute("aria-expanded", html.classList.contains("menu-aberto"));
sincronizar();
botao.addEventListener("click", () => {
  const aberto = html.classList.toggle("menu-aberto");
  if (!celular.matches) try { localStorage.setItem("menu", aberto ? "aberto" : "fechado"); } catch {}
  sincronizar();
});

// celular: tocar fora do menu ou apertar Esc fecha o menu
const fecharMenu = () => { html.classList.remove("menu-aberto"); sincronizar(); };
document.addEventListener("click", (e) => {
  if (celular.matches && html.classList.contains("menu-aberto") && !e.target.closest(".barra")) fecharMenu();
});
document.addEventListener("keydown", (e) => e.key === "Escape" && celular.matches && fecharMenu());

// página inicial: "boa noite · 02.11.2026", na hora de quem visita
const saudacao = document.querySelector(".saudacao-texto");
if (saudacao) {
  const agora = new Date();
  const hora = agora.getHours();
  const dia = (n) => String(n).padStart(2, "0");
  saudacao.textContent = `${hora >= 5 && hora < 12 ? "bom dia" : hora >= 12 && hora < 18 ? "boa tarde" : "boa noite"} · ${dia(agora.getDate())}.${dia(agora.getMonth() + 1)}.${agora.getFullYear()}`;
}

// página inicial: "N online", contado pelo worker em workers/online (escondido se ele não responder)
const online = document.querySelector(".online");
if (online) {
  // o mesmo id em toda visita deste navegador: atualizar a página ou abrir outra aba não soma mais um
  let id;
  try { id = localStorage.getItem("online-id") || (localStorage.setItem("online-id", crypto.randomUUID()), localStorage.getItem("online-id")); } catch (e) {}
  id ??= crypto.randomUUID();
  const avisar = () => document.hidden || fetch(online.dataset.url + "?id=" + id)
    .then((r) => r.json())
    .then(({ online: n }) => { online.textContent = n + " online"; online.hidden = false; })
    .catch(() => { online.hidden = true; });
  avisar();
  setInterval(avisar, 30000);
}

// página inicial: ferias.exe, contagem regressiva até a data do painel (meia-noite, no fuso de quem visita)
const contagem = document.querySelector(".contagem");
if (contagem) {
  const meiaNoite = (iso) => { const [a, m, d] = iso.split("-").map(Number); return new Date(a, m - 1, d); };
  const alvo = meiaNoite(contagem.dataset.data);
  const inicio = contagem.dataset.inicio ? meiaNoite(contagem.dataset.inicio) : null;
  const parte = (nome) => contagem.querySelector(`[data-parte="${nome}"]`);
  const barra = contagem.querySelector(".contagem-barra");
  const pct = contagem.querySelector(".contagem-pct");
  const dois = (n) => String(n).padStart(2, "0");
  let relogio;
  const tique = () => {
    const agora = new Date();
    const falta = alvo - agora;
    let progresso = 100;
    if (falta <= 0) {
      contagem.classList.add("chegou");
      parte("dias").textContent = "🎉";
      parte("rotulo").textContent = contagem.dataset.fim;
      ["h", "m", "s"].forEach((p) => (parte(p).textContent = "00"));
      clearInterval(relogio);
    } else {
      const seg = Math.floor(falta / 1000);
      // dias de calendário: vira à meia-noite, como numa folhinha
      const hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
      const dias = Math.round((alvo - hoje) / 86400000);
      parte("dias").textContent = dias;
      parte("rotulo").textContent = dias === 1 ? "dia" : "dias";
      parte("h").textContent = dois(Math.floor((seg % 86400) / 3600));
      parte("m").textContent = dois(Math.floor((seg % 3600) / 60));
      parte("s").textContent = dois(seg % 60);
      if (inicio) progresso = Math.min(100, Math.max(0, ((agora - inicio) / (alvo - inicio)) * 100));
    }
    if (barra) {
      barra.firstElementChild.style.width = progresso.toFixed(1) + "%";
      barra.setAttribute("aria-valuenow", Math.round(progresso));
      pct.textContent = Math.floor(progresso) + "%";
    }
  };
  tique();
  relogio = setInterval(tique, 1000);
}

// página inicial: novidades.txt minimiza (fica só a barra de título, no mesmo lugar) e maximiza (todas as entradas)
const novidades = document.querySelector(".novidades");
if (novidades) {
  const miolo = novidades.querySelector(".janela-miolo");
  const [minimizar, maximizar] = novidades.querySelectorAll(".janela-botoes button");
  const contagem = novidades.querySelector(".novidades-contagem");
  const total = Number(contagem.dataset.total);
  const calmo = matchMedia("(prefers-reduced-motion: reduce)");
  // troca o estado e anima do tamanho antigo para o novo (a janela cresce e encolhe a partir do topo)
  const trocar = (min, max) => {
    const antes = { janela: novidades.getBoundingClientRect(), miolo: miolo.offsetHeight };
    novidades.classList.toggle("minimizada", min);
    novidades.classList.toggle("maximizada", max);
    minimizar.setAttribute("aria-pressed", min);
    maximizar.setAttribute("aria-pressed", max);
    maximizar.textContent = max ? "❐" : "□";
    maximizar.setAttribute("aria-label", max ? "Restaurar: voltar às 5 mais recentes" : "Maximizar: ver todas as novidades");
    contagem.textContent = max || total <= 5 ? `${total} ${total === 1 ? "item" : "itens"}` : `5 de ${total} itens`;
    if (calmo.matches) return;
    const opcoes = { duration: 280, easing: "cubic-bezier(.2, .8, .3, 1)" };
    miolo.animate([{ height: antes.miolo + "px" }, { height: miolo.offsetHeight + "px" }], opcoes);
    novidades.animate([{ width: antes.janela.width + "px" }, { width: novidades.getBoundingClientRect().width + "px" }], opcoes);
  };
  minimizar.addEventListener("click", () => trocar(!novidades.classList.contains("minimizada"), false));
  maximizar.addEventListener("click", () => trocar(false, !novidades.classList.contains("maximizada")));
}

// o link com #id abre o item: subtítulo que expande, pasta que vira janela ou ficha da estante
const abrirDoLink = () => {
  const alvo = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (!alvo) return;
  const botao = alvo.querySelector(".pasta[data-janela], .carta");
  if (alvo.tagName === "DETAILS") {
    alvo.open = true;
    alvo.scrollIntoView();
  } else if (botao) {
    // pasta e estante abrem numa janela centralizada: rolar a página só atrapalharia
    botao.click();
  } else return;
  if (celular.matches) fecharMenu();
};
addEventListener("hashchange", abrirDoLink);
document.querySelectorAll("details[id]").forEach((d) =>
  d.addEventListener("toggle", () => d.open && history.replaceState(null, "", "#" + d.id))
);

// e-mail montado só quando alguém vai clicar: robôs que leem o HTML não encontram o endereço
document.querySelectorAll("a.email").forEach((a) => {
  const montar = () => (a.href = `mailto:${a.dataset.usuario}@${a.dataset.dominio}`);
  for (const evento of ["pointerenter", "focus", "touchstart"]) a.addEventListener(evento, montar, { once: true });
});

// busca por título e seção, ignorando acentos
const indice = JSON.parse(document.getElementById("indice-busca").textContent);
const campo = document.querySelector(".busca input");
const lista = document.querySelector(".resultados");
const normalizar = (s) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

campo.addEventListener("input", () => {
  const q = normalizar(campo.value.trim());
  if (!q) return lista.replaceChildren();
  const achados = indice.filter((r) => normalizar(`${r.titulo} ${r.secao}`).includes(q)).slice(0, 15);
  lista.replaceChildren(
    ...achados.map((r) => {
      const a = Object.assign(document.createElement("a"), { href: r.url, textContent: r.titulo });
      a.append(Object.assign(document.createElement("small"), { textContent: r.secao }));
      const li = document.createElement("li");
      li.append(a);
      return li;
    })
  );
  if (!achados.length) lista.append(Object.assign(document.createElement("li"), { textContent: "Nada encontrado." }));
});

// fotos: clicar amplia em tela cheia; setas, teclado e deslizar navegam entre as fotos do mesmo subtítulo
const visor = document.createElement("dialog");
visor.className = "visor";
visor.innerHTML = `<button type="button" class="visor-fechar" aria-label="Fechar">×</button><button type="button" class="visor-anterior" aria-label="Foto anterior">‹</button><figure><img alt=""><figcaption></figcaption></figure><button type="button" class="visor-proxima" aria-label="Próxima foto">›</button>`;
document.body.append(visor);
const [botaoFechar, botaoAnterior, figuraVisor, botaoProxima] = visor.children;
const imagemVisor = figuraVisor.querySelector("img");
const legendaVisor = figuraVisor.querySelector("figcaption");
let fotos = [];
let fotoAtual = 0;

// maior versão gerada na publicação (último item do srcset WebP), ou a própria imagem
const maiorVersao = (img) => img.closest("picture")?.querySelector("source")?.srcset.split(",").at(-1).trim().split(" ")[0] || img.currentSrc || img.src;

function mostrarFoto(i) {
  fotoAtual = (i + fotos.length) % fotos.length;
  const img = fotos[fotoAtual];
  imagemVisor.src = maiorVersao(img);
  imagemVisor.alt = img.alt;
  const legenda = img.closest("figure").querySelector("figcaption");
  legendaVisor.textContent = legenda
    ? [...legenda.children].filter((e) => !e.classList.contains("campo-vazio")).map((e) => e.textContent.trim()).filter(Boolean).join(" · ")
    : "";
  const sozinha = fotos.length < 2 ? "hidden" : "";
  botaoAnterior.style.visibility = botaoProxima.style.visibility = sozinha;
}

document.addEventListener("click", (e) => {
  const img = e.target.closest(".midia img");
  if (!img || html.classList.contains("edicao")) return;
  fotos = [...img.closest(".blocos").querySelectorAll(".midia img")];
  mostrarFoto(fotos.indexOf(img));
  visor.showModal();
});
botaoFechar.addEventListener("click", () => visor.close());
botaoAnterior.addEventListener("click", () => mostrarFoto(fotoAtual - 1));
botaoProxima.addEventListener("click", () => mostrarFoto(fotoAtual + 1));
visor.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") mostrarFoto(fotoAtual - 1);
  if (e.key === "ArrowRight") mostrarFoto(fotoAtual + 1);
});
let inicioToque = null;
let deslizou = false;
visor.addEventListener("pointerdown", (e) => { inicioToque = e.clientX; deslizou = false; });
visor.addEventListener("pointerup", (e) => {
  if (inicioToque === null) return;
  const dx = e.clientX - inicioToque;
  inicioToque = null;
  if (Math.abs(dx) > 50 && fotos.length > 1) { deslizou = true; mostrarFoto(fotoAtual + (dx < 0 ? 1 : -1)); }
});
// clicar no fundo escuro fecha (Esc já fecha, é o comportamento nativo do <dialog>)
visor.addEventListener("click", (e) => e.target === visor && !deslizou && visor.close());

// adesivos: arrastáveis (volta ao lugar ao recarregar); clique sem arrastar abre o link
let camada = 2;
document.querySelectorAll(".adesivo").forEach((el) => {
  let inicio = null;
  let arrastou = false;
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    inicio = { dx: e.clientX - el.offsetLeft, dy: e.clientY - el.offsetTop, x: e.clientX, y: e.clientY };
    arrastou = false;
    el.setPointerCapture(e.pointerId);
    el.style.zIndex = camada++;
  });
  el.addEventListener("pointermove", (e) => {
    if (!inicio) return;
    if (Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > 5) arrastou = true;
    if (!arrastou) return;
    el.classList.add("arrastando");
    el.style.left = e.clientX - inicio.dx + "px";
    el.style.top = e.clientY - inicio.dy + "px";
  });
  el.addEventListener("pointerup", () => {
    inicio = null;
    el.classList.remove("arrastando");
  });
  el.addEventListener("click", (e) => arrastou && e.preventDefault());
});

// ---------- segredos ----------
// balãozinho que sobe a partir de um adesivo
function balao(el, texto) {
  const area = el.closest("main");
  if (!area) return;
  const caixa = el.getBoundingClientRect();
  const areaCaixa = area.getBoundingClientRect();
  const bolha = Object.assign(document.createElement("span"), { className: "balao-miau", textContent: texto });
  bolha.style.left = caixa.left - areaCaixa.left + caixa.width / 2 + "px";
  // se o adesivo está colado no topo, o balão sai por baixo para não subir para fora da tela
  const acima = caixa.top - areaCaixa.top - 12;
  bolha.style.top = (acima < 48 ? caixa.bottom - areaCaixa.top + 6 : acima) + "px";
  area.append(bolha);
  setTimeout(() => bolha.remove(), 1200);
}

// miado sintetizado na hora: um "miau" sem arquivo de som para baixar
let audio;
function miar() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume?.();
  } catch { return; }
  const agora = audio.currentTime;
  const osc = audio.createOscillator();
  const filtro = audio.createBiquadFilter();
  const volume = audio.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(430, agora);
  osc.frequency.exponentialRampToValueAtTime(640, agora + 0.16);
  osc.frequency.exponentialRampToValueAtTime(330, agora + 0.58);
  filtro.type = "bandpass";
  filtro.Q.value = 4.5;
  filtro.frequency.setValueAtTime(950, agora);
  filtro.frequency.exponentialRampToValueAtTime(1600, agora + 0.18);
  filtro.frequency.exponentialRampToValueAtTime(760, agora + 0.55);
  volume.gain.setValueAtTime(0.0001, agora);
  volume.gain.exponentialRampToValueAtTime(0.22, agora + 0.07);
  volume.gain.exponentialRampToValueAtTime(0.0001, agora + 0.6);
  osc.connect(filtro).connect(volume).connect(audio.destination);
  osc.start(agora);
  osc.stop(agora + 0.62);
}

// cinco cliques no gato e ele responde
document.querySelectorAll('.adesivo[data-segredo="miar"]').forEach((gato) => {
  let cliques = 0;
  let ultimo = 0;
  gato.addEventListener("click", () => {
    const agora = Date.now();
    cliques = agora - ultimo > 2000 ? 1 : cliques + 1;
    ultimo = agora;
    if (cliques < 5) return;
    cliques = 0;
    miar();
    balao(gato, "miau!");
  });
});

// ---------- filtros das páginas ----------
// Uma barra serve estante, galerias e seções. Cada grupo de botões é um eixo (ano, mês,
// tipo...) e vale junto com os outros: escolher "2026" e "livros" mostra só livros de 2026.
// Clicar de novo no botão aceso desliga aquele eixo, igual ao "tudo".
//
// As opções acompanham o que sobrou: um botão só aparece se ainda levar a algum item,
// considerando os outros eixos. Se nenhum jogo foi jogado em janeiro, "janeiro" some ao
// escolher "jogos" — e volta ao sair dali.
//
// Mês é gravado com o ano junto ("2026-janeiro"). Sem isso dava para pedir 2026 e janeiro
// e receber um item que só existiu em janeiro de 2025.
const barraFiltros = document.querySelector(".filtros");
if (barraFiltros) {
  const itens = [...document.querySelectorAll(".filtravel")];
  const vazio = document.querySelector(".filtros-vazio");
  const grupos = [...barraFiltros.querySelectorAll(".filtro-grupo")];
  const escolhas = new Map(grupos.map((g) => [g.dataset.grupo, ""])); // eixo -> escolha ("" = todos)

  // getAttribute e não dataset: os nomes dos eixos vêm de dados, sem virar camelCase
  const valoresDe = (item, eixo) => (item.getAttribute("data-f-" + eixo) || "").split("|");
  const botoesDe = (grupo) => [...grupo.querySelectorAll("button")];
  // passa por todos os eixos, menos os que estiverem sendo ignorados
  const passa = (item, ignorados = []) =>
    [...escolhas].every(([eixo, valor]) => ignorados.includes(eixo) || !valor || valoresDe(item, eixo).includes(valor));

  function aplicarFiltros() {
    let visiveis = 0;
    for (const item of itens) {
      const cabe = passa(item);
      item.hidden = !cabe;
      if (!cabe) continue;
      // reinicia a entrada em cascata só para quem continua na tela
      item.style.setProperty("--atraso", visiveis * 35 + "ms");
      item.style.animation = "none";
      void item.offsetWidth;
      item.style.animation = "";
      visiveis += 1;
    }
    if (vazio) vazio.hidden = visiveis > 0;

    // o ano que dá sentido aos meses: o escolhido, o do mês escolhido, ou o único à vista
    const anosAVista = [...new Set(itens.filter((i) => !i.hidden).flatMap((i) => valoresDe(i, "ano")).filter(Boolean))];
    const anoContexto = escolhas.get("ano") || (escolhas.get("mes") || "").split("-")[0] || (anosAVista.length === 1 ? anosAVista[0] : "");

    let limpou = false;
    for (const grupo of grupos) {
      const eixo = grupo.dataset.grupo;
      // a escolha do próprio eixo não conta, senão só ela sobraria. O ano também ignora o mês:
      // o mês é de um ano só, e contá-lo prenderia a barra no ano dele (dá para trocar de ano
      // direto; o mês do ano antigo cai logo abaixo)
      const ignorados = eixo === "ano" ? [eixo, "mes"] : [eixo];
      const alcancaveis = itens.filter((i) => passa(i, ignorados));
      let sobrou = false;
      for (const botao of botoesDe(grupo)) {
        if (!botao.dataset.valor) continue; // o "tudo" fica sempre
        const leva = alcancaveis.some((i) => valoresDe(i, eixo).includes(botao.dataset.valor));
        // sem um ano em foco os meses ficam ambíguos ("janeiro" de qual ano?): o grupo todo espera
        const doAnoEmFoco = !botao.dataset.ano || botao.dataset.ano === anoContexto;
        botao.hidden = !(leva && doAnoEmFoco);
        if (!botao.hidden) sobrou = true;
      }
      grupo.hidden = !sobrou;

      // escolha que deixou de existir (mês de outro ano, tipo sem itens) é descartada
      const aceso = botoesDe(grupo).find((b) => b.dataset.valor === escolhas.get(eixo));
      if (aceso && aceso.hidden) {
        escolhas.set(eixo, "");
        botoesDe(grupo).forEach((b) => b.setAttribute("aria-pressed", !b.dataset.valor));
        limpou = true;
      }
    }
    // soltar um eixo só abre opções, nunca fecha: não vira laço
    if (limpou) aplicarFiltros();
  }

  const escolher = (grupo, valor) => {
    escolhas.set(grupo.dataset.grupo, valor);
    botoesDe(grupo).forEach((b) => b.setAttribute("aria-pressed", b.dataset.valor === valor));
  };

  for (const grupo of grupos) {
    const eixo = grupo.dataset.grupo;
    for (const botao of botoesDe(grupo)) {
      botao.addEventListener("click", () => {
        escolher(grupo, escolhas.get(eixo) === botao.dataset.valor ? "" : botao.dataset.valor);
        aplicarFiltros();
      });
    }
  }

  // A página já abre no período mais recente: o último ano e, onde há meses, o último mês
  // dele. O "tudo" de cada eixo continua a um clique. Exceção: link direto para um item
  // (#slug) de outro período — aí nada é pré-escolhido, senão ele sumiria. Página marcada
  // para abrir em "tudo" (trajetória: vale a história inteira) também fica sem pré-escolha.
  const grupoAno = grupos.find((g) => g.dataset.grupo === "ano");
  if (grupoAno && !barraFiltros.hasAttribute("data-abrir-em-tudo")) {
    const grupoMes = grupos.find((g) => g.dataset.grupo === "mes");
    const anoAtual = String(Math.max(...botoesDe(grupoAno).map((b) => Number(b.dataset.valor)).filter(Boolean)));
    // os meses de um ano vêm em ordem de calendário: o último do ano é o mais recente
    const mesAtual = grupoMes ? (botoesDe(grupoMes).filter((b) => b.dataset.ano === anoAtual).pop()?.dataset.valor || "") : "";
    // item ainda sem data (recém-chegado, em andamento) é do agora: conta como o período mais recente
    for (const item of itens) {
      if (item.getAttribute("data-f-ano")) continue;
      item.setAttribute("data-f-ano", anoAtual);
      if (mesAtual) item.setAttribute("data-f-mes", mesAtual);
    }
    const alvo = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    const alvoFica = !alvo || !alvo.classList.contains("filtravel") ||
      (valoresDe(alvo, "ano").includes(anoAtual) && (!mesAtual || valoresDe(alvo, "mes").includes(mesAtual)));
    if (anoAtual !== "-Infinity" && alvoFica) {
      escolher(grupoAno, anoAtual);
      if (mesAtual) escolher(grupoMes, mesAtual);
    }
  }
  aplicarFiltros(); // já entra escondendo o que não leva a lugar nenhum
}

// ---------- estante: ficha de um item ----------
const estante = document.querySelector(".estante");
if (estante) {
  // ficha completa do item, aberta numa janela sobre a página ("a_odisseia.txt")
  const folha = document.createElement("dialog");
  folha.className = "janela janela-ficha";
  folha.innerHTML = `<div class="janela-barra"><span class="janela-titulo"></span><span class="janela-botoes"><span aria-hidden="true">_</span><span aria-hidden="true">❐</span><button type="button" class="janela-fechar" aria-label="Fechar">✕</button></span></div>
    <div class="janela-corpo"></div><div class="janela-status"><span></span><span></span></div>`;
  document.body.append(folha);
  const [titulo, corpo, status] = [".janela-titulo", ".janela-corpo", ".janela-status"].map((s) => folha.querySelector(s));
  folha.querySelector(".janela-fechar").addEventListener("click", () => folha.close());
  folha.addEventListener("click", (e) => e.target === folha && folha.close());

  estante.addEventListener("click", (e) => {
    const carta = e.target.closest(".carta");
    if (!carta) return;
    const ficha = carta.parentElement.querySelector("template").content.cloneNode(true);
    const nome = ficha.querySelector("h2").textContent;
    titulo.textContent = nome.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") + ".txt";
    folha.setAttribute("aria-label", nome);
    const [tipo, quando] = status.children;
    tipo.textContent = ficha.querySelector(".tipo").textContent;
    // a primeira data vai para a barra de status (as pausas continuam no corpo)
    const data = ficha.querySelector(".quando");
    quando.textContent = data?.textContent ?? "";
    data?.remove();
    corpo.replaceChildren(ficha);
    folha.showModal();
  });
}

// ---------- outros projetos: pastas que abrem em janela ----------
document.querySelectorAll(".pasta[data-janela]").forEach((pasta) => {
  const janela = document.getElementById(pasta.dataset.janela);
  if (janela) pasta.addEventListener("click", () => janela.showModal());
});
document.querySelectorAll(".janela").forEach((janela) => {
  janela.querySelector(".janela-fechar").addEventListener("click", () => janela.close());
  janela.addEventListener("click", (e) => e.target === janela && janela.close());
});

// ---------- modo cozinha ----------
// A receita abre sobre a página com o fundo desfocado, a tela não apaga enquanto está aberta
// e cada ingrediente pode ser riscado com um toque.
const botoesCozinha = document.querySelectorAll(".botao-cozinha");
if (botoesCozinha.length) {
  const cozinha = document.createElement("dialog");
  cozinha.className = "cozinha";
  cozinha.innerHTML =
    '<div class="cozinha-topo"><strong></strong><span class="acoes"><span class="acesa"></span>' +
    '<button type="button" class="cozinha-imprimir">Imprimir</button>' +
    '<button type="button" class="cozinha-fechar" aria-label="Fechar">×</button></span></div>' +
    '<div class="cozinha-corpo"></div>';
  document.body.append(cozinha);
  const tituloCozinha = cozinha.querySelector("strong");
  const corpoCozinha = cozinha.querySelector(".cozinha-corpo");
  const avisoTela = cozinha.querySelector(".acesa");
  let receitaAberta = null;

  // mantém a tela acesa enquanto a receita está aberta (quando o navegador permite)
  let trava = null;
  async function manterAcesa() {
    try {
      trava = await navigator.wakeLock?.request("screen");
      avisoTela.textContent = trava ? "tela acesa" : "";
    } catch {
      avisoTela.textContent = "";
    }
  }
  function soltarTela() {
    trava?.release?.().catch(() => {});
    trava = null;
    avisoTela.textContent = "";
  }
  // voltar para a aba depois de o celular bloquear precisa pedir a trava de novo
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && cozinha.open && !trava) manterAcesa();
  });

  function montarCozinha(detalhe) {
    tituloCozinha.textContent = detalhe.querySelector("summary h2").textContent.trim();
    corpoCozinha.replaceChildren();

    const ficha = detalhe.querySelector(".ficha:not(.campo-vazio)");
    if (ficha) corpoCozinha.append(ficha.cloneNode(true));

    const ingredientes = [...detalhe.querySelectorAll('[data-editar="lista"] li')].map((li) => li.textContent.trim()).filter(Boolean);
    if (ingredientes.length) {
      const coluna = document.createElement("section");
      coluna.className = "coluna-ingredientes";
      coluna.append(Object.assign(document.createElement("h3"), { textContent: "Ingredientes" }));
      const lista = document.createElement("ul");
      lista.className = "ingredientes";
      lista.append(
        ...ingredientes.map((nome) => {
          const li = Object.assign(document.createElement("li"), { textContent: nome, tabIndex: 0 });
          li.setAttribute("role", "checkbox");
          li.setAttribute("aria-checked", "false");
          return li;
        })
      );
      coluna.append(lista);
      corpoCozinha.append(coluna);
    }

    const passos = [...detalhe.querySelectorAll(".item .texto:not(.campo-vazio)")];
    if (passos.length) {
      const coluna = document.createElement("section");
      coluna.className = "coluna-passos";
      coluna.append(Object.assign(document.createElement("h3"), { textContent: "Preparo" }));
      const caixa = document.createElement("div");
      caixa.className = "passos";
      passos.forEach((p) => caixa.append(...[...p.cloneNode(true).childNodes]));
      coluna.append(caixa);
      corpoCozinha.append(coluna);
    }
  }

  // riscar um ingrediente com toque, clique ou teclado
  const riscar = (li) => li.setAttribute("aria-checked", li.getAttribute("aria-checked") !== "true");
  corpoCozinha.addEventListener("click", (e) => {
    const li = e.target.closest(".ingredientes li");
    if (li) riscar(li);
  });
  corpoCozinha.addEventListener("keydown", (e) => {
    const li = e.target.closest(".ingredientes li");
    if (li && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      riscar(li);
    }
  });

  botoesCozinha.forEach((botao) =>
    botao.addEventListener("click", () => {
      receitaAberta = botao.closest("details");
      montarCozinha(receitaAberta);
      cozinha.showModal();
      manterAcesa();
    })
  );
  cozinha.querySelector(".cozinha-fechar").addEventListener("click", () => cozinha.close());
  cozinha.addEventListener("close", soltarTela);
  cozinha.querySelector(".cozinha-imprimir").addEventListener("click", () => {
    cozinha.close();
    imprimirReceita(receitaAberta);
  });
}

// ---------- imprimir uma receita ----------
// Some com o resto da página e deixa só a receita escolhida, com quadradinhos para marcar.
function imprimirReceita(detalhe) {
  if (!detalhe) return;
  const abertoAntes = detalhe.open;
  detalhe.open = true;
  detalhe.classList.add("imprimindo");
  html.classList.add("imprimindo-receita");
  const limpar = () => {
    html.classList.remove("imprimindo-receita");
    detalhe.classList.remove("imprimindo");
    detalhe.open = abertoAntes;
  };
  addEventListener("afterprint", limpar, { once: true });
  print();
}
document.querySelectorAll(".botao-imprimir").forEach((botao) => botao.addEventListener("click", () => imprimirReceita(botao.closest("details"))));

// por último: os botões de pasta e de estante já existem quando um link com #id é aberto
abrirDoLink();
