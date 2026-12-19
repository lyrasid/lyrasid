// Jogos da Steam: filtros, tabela e roleta. Os dados vêm de _data/jogos.csv (chaves curtas: ver _data/jogos.js).
const TODOS = JSON.parse(document.getElementById("dados-jogos").textContent).map((j, i) => ({ ...j, i }));
const $ = (s) => document.querySelector(s);
const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const num = (n) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const semAcento = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const reduzMovimento = matchMedia("(prefers-reduced-motion: reduce)");

// ---------- filtros ----------
// Cada grupo tem uma lista de valores na ordem em que faz sentido ler; o que não estiver nela entra no fim.
const GRUPOS = [
  { chave: "s", rotulo: "Status", ordem: ["Nunca abri", "Testei (menos de 2h)", "Joguei um pouco", "Joguei muito"], valores: (j) => [j.s] },
  { chave: "f", rotulo: "Duração", ordem: ["Curto (até 5h)", "Médio (5–15h)", "Longo (15–40h)", "Muito longo (40h+)", "Sem fim / online", "A verificar"], valores: (j) => [j.f] },
  { chave: "h", rotulo: "Tem história?", ordem: ["Sim", "Parcial", "Não", "?"], valores: (j) => [j.h], rotuloDe: (v) => (v === "?" ? "não sei" : v) },
  // "Solo/Co-op" conta como solo e como co-op
  { chave: "m", rotulo: "Modo", ordem: ["Solo", "Co-op", "Online", "Local"], valores: (j) => j.m.split("/").filter((m) => m !== "?") },
];
const filtro = { busca: "", comecar: false, s: "", f: "", h: "", m: "" };

const passa = (j) =>
  (!filtro.comecar || j.c) &&
  (!filtro.busca || semAcento(`${j.n} ${j.t}`).includes(filtro.busca)) &&
  GRUPOS.every(({ chave, valores }) => !filtro[chave] || valores(j).includes(filtro[chave]));

function desenharGrupos() {
  $(".jogos-grupos").innerHTML = GRUPOS.map(({ chave, rotulo, ordem, valores, rotuloDe }) => {
    const presentes = new Set(TODOS.flatMap(valores));
    const opcoes = [...ordem.filter((v) => presentes.has(v)), ...[...presentes].filter((v) => !ordem.includes(v))];
    return `<div class="jogos-grupo" data-grupo="${chave}"><span class="jogos-rotulo">${rotulo}</span>` +
      `<button type="button" data-valor="" aria-pressed="true">tudo</button>` +
      opcoes.map((v) => `<button type="button" data-valor="${esc(v)}" aria-pressed="false">${esc(rotuloDe ? rotuloDe(v) : v)}</button>`).join("") + `</div>`;
  }).join("");
}

// ---------- tabela ----------
let ordenar = { campo: "", baixo: false }; // campo vazio = ordem da planilha
const COMPARAR = {
  n: (a, b) => a.n.localeCompare(b.n, "pt-BR"),
  d: (a, b) => (a.d ?? Infinity) - (b.d ?? Infinity), // sem duração conhecida vai para o fim
  s: (a, b) => GRUPOS[0].ordem.indexOf(a.s) - GRUPOS[0].ordem.indexOf(b.s),
  j: (a, b) => a.j - b.j,
};
const duracao = (j) => (j.d != null ? `${num(j.d)} h` : j.f === "Sem fim / online" ? "sem fim" : "a verificar");
// de onde veio a duração; sem fonte, é a estimativa da planilha original
const fonte = (j) => (j.d != null ? `<small>${esc(j.o ? `${j.o} · confiança ${j.q.toLowerCase()}` : "estimativa sem fonte")}</small>` : "");

const POR_PAGINA = 25;
let pagina = 1;
let filtrados = TODOS;
let lista = TODOS; // os filtrados, já na ordem da tabela

function desenharTabela() {
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
  $(".jogos-tabela tbody").innerHTML = lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA).map((j) =>
    `<tr><th scope="row">${esc(j.n)}${j.c ? ` <span class="jogos-selo">começar por aqui</span>` : ""}<small>${esc(j.t === "?" ? "tipo a descobrir" : j.t)}</small></th>` +
    `<td>${duracao(j)}${fonte(j)}</td><td>${esc(j.s)}</td><td>${j.j ? `${num(j.j)} h` : "—"}</td><td>${esc(j.m === "?" ? "—" : j.m)}</td></tr>`).join("") ||
    `<tr><td colspan="5" class="vazio">Nenhum jogo com esses filtros.</td></tr>`;
  $(".jogos-paginas").hidden = paginas === 1;
  $(".jogos-paginas span").textContent = `página ${pagina} de ${paginas}`;
  $(".jogos-paginas [data-passo='-1']").disabled = pagina === 1;
  $(".jogos-paginas [data-passo='1']").disabled = pagina === paginas;
}

function filtrar() {
  filtrados = TODOS.filter(passa);
  lista = [...filtrados];
  pagina = 1;
  if (ordenar.campo) lista.sort((a, b) => (COMPARAR[ordenar.campo](a, b) || a.i - b.i) * (ordenar.baixo ? -1 : 1));
  $(".jogos-resumo").innerHTML = `<strong>${TODOS.length}</strong> jogos na biblioteca · <strong>${TODOS.filter((j) => j.c).length}</strong> para começar por aqui · ` +
    `<strong>${TODOS.filter((j) => j.s === "Nunca abri").length}</strong> que eu nunca abri` +
    (filtrados.length < TODOS.length ? ` · mostrando <strong>${filtrados.length}</strong>` : "");
  desenharTabela();
  document.querySelectorAll(".jogos-tabela th[scope=col]").forEach((th) => {
    const b = th.querySelector("button");
    th.setAttribute("aria-sort", b && b.dataset.ordem === ordenar.campo ? (ordenar.baixo ? "descending" : "ascending") : "none");
  });
  desenharRoda();
  atualizarPool();
}

// ---------- roleta ----------
const MAX_FATIAS = 16; // com mais jogos que isso, a roda mostra uma amostra e o sorteio continua valendo para todos
const CORES = ["#e9c3c8", "#f3d98a", "#e8b04a", "#c9a27a", "#b7c08a", "#d9a0aa"];
const TINTA = "#2b1d16";
const roda = $(".roleta-roda");
const botao = $(".roleta-girar");
const resultado = $(".roleta-resultado");
let fatias = [];
let angulo = 0; // rotação acumulada da roda, em graus
let girando = false;

const embaralhar = (lista) => {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; }
  return a;
};
const sortear = (lista) => lista[Math.floor(Math.random() * lista.length)];

function desenharRoda() {
  if (girando) return;
  fatias = filtrados.length <= MAX_FATIAS ? filtrados : embaralhar(filtrados).slice(0, MAX_FATIAS);
  pintarRoda();
}

function pintarRoda() {
  const lado = roda.clientWidth || 440;
  const dpr = window.devicePixelRatio || 1;
  roda.width = roda.height = Math.round(lado * dpr);
  const c = roda.getContext("2d");
  c.scale(dpr, dpr);
  const r = lado / 2;
  c.translate(r, r);
  const n = fatias.length;
  if (!n) {
    c.fillStyle = "#e7e3d9";
    c.beginPath(); c.arc(0, 0, r - 3, 0, 7); c.fill();
    c.lineWidth = 3; c.strokeStyle = TINTA; c.stroke();
    return;
  }
  const passo = (Math.PI * 2) / n;
  c.lineWidth = 2;
  c.strokeStyle = TINTA;
  c.textBaseline = "middle";
  c.font = `${Math.max(11, Math.min(17, lado / (n > 10 ? 27 : 22)))}px Narnoor, serif`;
  fatias.forEach((j, k) => {
    const de = -Math.PI / 2 + k * passo; // a fatia 0 começa no topo e vai no sentido horário
    // a última fatia não repete a cor da primeira
    c.fillStyle = CORES[k === n - 1 && n > 1 && k % CORES.length === 0 ? 2 : k % CORES.length];
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r - 3, de, de + passo); c.closePath(); c.fill(); c.stroke();
    c.save();
    c.rotate(de + passo / 2);
    c.fillStyle = TINTA;
    c.textAlign = "right";
    let nome = j.n;
    const largura = r - 16 - r * 0.28 - 6; // do aro até perto do botão do meio
    while (c.measureText(nome).width > largura && nome.length > 4) nome = nome.slice(0, -2).trimEnd();
    c.fillText(nome === j.n ? nome : nome + "…", r - 16, 0);
    c.restore();
  });
  c.beginPath(); c.arc(0, 0, r - 3, 0, 7); c.lineWidth = 3; c.stroke();
}

function atualizarPool() {
  const n = filtrados.length;
  $(".roleta-pool").textContent = !n ? "Nenhum jogo com esses filtros: a roleta não tem o que sortear."
    : n === 1 ? "Só um jogo passa pelos filtros."
    : `Sorteando entre ${n} jogos${n > MAX_FATIAS ? ` (a roda mostra ${MAX_FATIAS} por vez, mas todos concorrem)` : ""}.`;
  botao.disabled = !n || girando;
  if (!girando) resultado.innerHTML = "";
}

function mostrar(j) {
  const linhas = [
    j.t !== "?" && j.t,
    j.m !== "?" && j.m,
    j.d != null ? `${num(j.d)} h para zerar` : j.f === "Sem fim / online" ? "sem fim" : null,
    j.s === "Nunca abri" ? "nunca abri" : `${j.s.toLowerCase()} · ${num(j.j)} h jogadas`,
    j.h === "Sim" ? "tem história" : j.h === "Parcial" ? "história parcial" : j.h === "Não" ? "sem história" : null,
  ].filter(Boolean);
  resultado.innerHTML = `<p class="roleta-rotulo">próximo jogo</p><p class="roleta-nome">${esc(j.n)}</p><p class="roleta-detalhe">${linhas.map(esc).join(" · ")}</p>`;
  botao.textContent = "girar de novo";
}

function girar() {
  if (girando || !filtrados.length) return;
  girando = true;
  botao.disabled = true;
  resultado.innerHTML = "";
  const vencedor = sortear(filtrados);
  // a roda mostra o vencedor mais uma amostra dos outros (ou todos, se forem poucos)
  fatias = filtrados.length <= MAX_FATIAS ? filtrados : embaralhar([vencedor, ...embaralhar(filtrados.filter((j) => j !== vencedor)).slice(0, MAX_FATIAS - 1)]);
  const k = fatias.indexOf(vencedor);
  const passo = 360 / fatias.length;

  // volta a roda para zero sem animar e a redesenha com as fatias novas
  roda.style.transition = "none";
  angulo = 0;
  roda.style.transform = "rotate(0deg)";
  pintarRoda();
  roda.offsetWidth; // força o navegador a aplicar o zero antes da volta

  // o ponteiro fica no topo: a fatia k tem de parar com o meio (mais uma folga dentro dela) embaixo dele
  const folga = (Math.random() - 0.5) * passo * 0.7;
  const alvo = 360 * (5 + Math.floor(Math.random() * 3)) + (360 - ((k + 0.5) * passo + folga));
  const terminar = () => { girando = false; botao.disabled = false; mostrar(vencedor); };

  if (reduzMovimento.matches) {
    angulo = alvo;
    roda.style.transform = `rotate(${angulo}deg)`;
    return terminar();
  }
  roda.style.transition = "transform 4.6s cubic-bezier(.12, .6, .12, 1)";
  angulo = alvo;
  roda.style.transform = `rotate(${angulo}deg)`;
  let fim = false;
  const uma = () => { if (!fim) { fim = true; terminar(); } };
  roda.addEventListener("transitionend", uma, { once: true });
  setTimeout(uma, 5000); // se o navegador não avisar o fim da animação
}

// ---------- eventos ----------
$(".jogos-busca input").addEventListener("input", (e) => { filtro.busca = semAcento(e.target.value.trim()); filtrar(); });
$("[data-comecar]").addEventListener("change", (e) => { filtro.comecar = e.target.checked; filtrar(); });
$(".jogos-grupos").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-valor]");
  if (!b) return;
  const grupo = b.closest("[data-grupo]");
  filtro[grupo.dataset.grupo] = b.dataset.valor;
  grupo.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
  filtrar();
});
// clicar de novo no mesmo título inverte; a terceira vez volta para a ordem da planilha
$(".jogos-tabela thead").addEventListener("click", (e) => {
  const campo = e.target.closest("button[data-ordem]")?.dataset.ordem;
  if (!campo) return;
  if (ordenar.campo !== campo) ordenar = { campo, baixo: campo === "j" }; // horas jogadas começa pelo maior
  else if (ordenar.baixo === (campo === "j")) ordenar = { campo, baixo: !ordenar.baixo };
  else ordenar = { campo: "", baixo: false };
  filtrar();
});
$(".jogos-paginas").addEventListener("click", (e) => {
  const passo = Number(e.target.closest("button[data-passo]")?.dataset.passo);
  if (!passo) return;
  pagina += passo;
  desenharTabela();
  $(".jogos-titulo-lista").scrollIntoView(); // volta ao começo da lista
});
botao.addEventListener("click", girar);
// a roda é desenhada em pixels: redesenha se a janela mudar de tamanho
let largura = roda.clientWidth;
new ResizeObserver(() => { if (roda.clientWidth !== largura) { largura = roda.clientWidth; if (!girando) pintarRoda(); } }).observe(roda);

desenharGrupos();
filtrar();
// a fonte do site carrega depois: quando chegar, a roda é pintada de novo com ela
document.fonts?.load("16px Narnoor").then(() => { if (!girando) pintarRoda(); });
