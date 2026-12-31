// Vida em semanas: uma linha por ano do calendário, de janeiro a dezembro, 52 quadradinhos por linha.
// A semana k de um ano começa em 1º de janeiro + 7k dias; a 52ª leva junto o dia ou dois que sobram.
// A primeira linha começa na semana do nascimento e a última termina na véspera dos 80 anos.
const { vida, mundo } = JSON.parse(document.getElementById("dados-semanas").textContent);
const $ = (s) => document.querySelector(s);
const DIA = 864e5;
const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// datas como dias UTC: horário de verão não desloca semana
const dia = (iso) => { const [a, m, d] = iso.split("-").map(Number); return Date.UTC(a, m - 1, d); };
const hojeLocal = new Date();
const HOJE = Date.UTC(hojeLocal.getFullYear(), hojeLocal.getMonth(), hojeLocal.getDate());
const [NA, NM, ND] = vida.nascimento.split("-").map(Number);
const ANOS = vida.anos || 80;
const aniversario = (idade) => Date.UTC(NA + idade, NM - 1, ND);

// linha = anos depois do ano de nascimento; semana = 0 a 51 dentro do ano
function semanaDe(t) {
  const ano = new Date(t).getUTCFullYear();
  return { linha: ano - NA, semana: Math.min(51, Math.floor((t - Date.UTC(ano, 0, 1)) / DIA / 7)) };
}
const indice = ({ linha, semana }) => linha * 52 + semana;
function periodoDa(i) {
  const ano = NA + Math.floor(i / 52), s = i % 52;
  const inicio = Date.UTC(ano, 0, 1) + s * 7 * DIA;
  return { inicio, fim: s === 51 ? Date.UTC(ano, 11, 31) : inicio + 6 * DIA };
}
function idadeEm(t) {
  const idade = new Date(t).getUTCFullYear() - NA;
  return t < aniversario(idade) ? idade - 1 : idade;
}

const FASES = [
  ["bebê", 0, 2], ["criança", 3, 9], ["pré-adolescente", 10, 12], ["adolescente", 13, 17],
  ["jovem", 18, 24], ["jovem adulto", 25, 34], ["adulto", 35, 59], ["idoso", 60, ANOS - 1],
];
// cores da marca, do claro ao escuro (sem azul: azul só na pauta do caderno)
const CORES = ["#e9c3c8", "#f3d98a", "#e8b04a", "#c9a27a", "#b7c08a", "#8e9a5b", "#b76e7e", "#8e3b4f"];
const TIPOS = { estudo: "Estudo", trabalho: "Trabalho", moradia: "Onde morei" };

const AGORA = indice(semanaDe(HOJE));
const NASCEU = indice(semanaDe(aniversario(0))); // primeira semana da grade
const TOTAL = indice(semanaDe(aniversario(ANOS) - DIA)) + 1; // índice seguinte ao da última
// cada fase ocupa anos inteiros do calendário: começa no janeiro do ano em que se faz a idade
const faixaDaFase = (de, ate) => ({ de: Math.max(de * 52, NASCEU), ate: (ate === ANOS - 1 ? TOTAL : (ate + 1) * 52) - 1 });

// ---------- acontecimentos por semana ----------
const pessoais = (vida.acontecimentos ?? []).filter((a) => a.data).map((a) => ({ ...a, onde: "eu" }));
// aniversários até hoje entram sozinhos; um acontecimento já gravado no dia (com detalhe) fica no lugar
for (let k = 1; aniversario(k) <= HOJE; k++) {
  const data = vida.nascimento.replace(/^\d+/, NA + k);
  if (!pessoais.some((a) => a.data === data)) pessoais.push({ data, titulo: `Aniversário de ${k} ano${k > 1 ? "s" : ""}`, onde: "eu" });
}
const todos = [...pessoais, ...mundo].filter((a) => dia(a.data) >= aniversario(0)).sort((a, b) => dia(a.data) - dia(b.data));
function acontecimentosDa(i, mostrar) {
  const { inicio, fim } = periodoDa(i);
  return todos.filter((a) => mostrar.has(a.onde) && dia(a.data) <= fim && dia(a.fim || a.data) >= inicio); // o painel grava "Até" vazio como ""
}

// ---------- estado ----------
let cor = "fases";
let mostrar = new Set(["eu"]);
try { JSON.parse(localStorage.getItem("semanas-mundo") ?? "[]").forEach((o) => mostrar.add(o)); } catch {}
document.querySelectorAll("[data-onde]").forEach((c) => (c.checked = mostrar.has(c.dataset.onde)));

// cor de cada semana vivida conforme o modo; semanas futuras ficam cinza
function coresDasSemanas() {
  const cores = new Array(TOTAL).fill(null);
  if (cor === "fases") {
    FASES.forEach(([, de, ate], f) => { const faixa = faixaDaFase(de, ate); for (let i = faixa.de; i <= faixa.ate; i++) cores[i] = CORES[f]; });
  } else {
    periodos().forEach((p) => { for (let i = p.de; i <= p.ate; i++) cores[i] = p.cor; });
  }
  return cores;
}
// períodos da aba, em semanas, na ordem do tempo; fim em branco = até esta semana
const periodos = () => (vida.periodos ?? [])
  .filter((p) => p.tipo === cor && p.inicio)
  .map((p) => ({ ...p, de: indice(semanaDe(Math.max(dia(p.inicio), aniversario(0)))), ate: Math.min(p.fim ? indice(semanaDe(dia(p.fim))) : AGORA, TOTAL - 1) }))
  .sort((a, b) => a.de - b.de)
  .map((p, n) => ({ ...p, cor: CORES[(n * 3) % CORES.length] }));

const mesAno = (t) => new Date(t).toLocaleDateString("pt-BR", { month: "short", year: "numeric", timeZone: "UTC" });
const intervalo = (de, ate) => `${mesAno(periodoDa(de).inicio)} – ${mesAno(periodoDa(ate).fim)}`;

// Blocos da grade. Nas fases, um por fase (em anos inteiros). Nas outras abas, um por período,
// cortado na semana exata, com o tempo entre períodos e o que ainda vem em blocos sem nome.
function blocos() {
  if (cor === "fases") return FASES.map(([nome, de, ate]) => ({ titulo: `${nome} <small>${de}–${ate} anos</small>`, ...faixaDaFase(de, ate) }));
  const lista = [];
  const intervaloSemNome = (de, ate) => de <= ate && lista.push({ titulo: `<small>${intervalo(de, ate)}</small>`, de, ate });
  let cursor = NASCEU;
  for (const p of periodos()) {
    const de = Math.max(p.de, cursor); // período que começa dentro de outro continua do fim do anterior
    if (de > p.ate) continue;
    intervaloSemNome(cursor, de - 1);
    lista.push({ titulo: `${esc(p.nome)} <small>${mesAno(dia(p.inicio))} – ${p.fim ? mesAno(dia(p.fim)) : "hoje"}</small>`, de, ate: p.ate });
    cursor = p.ate + 1;
  }
  intervaloSemNome(cursor, Math.min(AGORA - 1, TOTAL - 1));
  cursor = Math.max(cursor, AGORA);
  if (cursor < TOTAL) lista.push({ titulo: "daqui para a frente", de: cursor, ate: TOTAL - 1 });
  return lista;
}

// ---------- desenho ----------
function desenharGrade() {
  const cores = coresDasSemanas();
  const marcadas = new Map(); // índice -> "eu" | "mundo"
  todos.filter((a) => mostrar.has(a.onde)).forEach((a) => {
    const de = indice(semanaDe(dia(a.data)));
    const ate = a.fim ? indice(semanaDe(dia(a.fim))) : de;
    for (let i = de; i <= ate && i < TOTAL; i++) if (marcadas.get(i) !== "eu") marcadas.set(i, a.onde === "eu" ? "eu" : i === de ? "mundo" : "faixa");
  });
  let html = "";
  for (const { titulo, de, ate } of blocos()) {
    html += `<section class="semanas-fase"><h3>${titulo}</h3>`;
    for (let linha = Math.floor(de / 52); linha <= Math.floor(ate / 52); linha++) {
      // o número é a idade que se faz naquele ano; aparece só no bloco em que a linha começa
      html += `<div class="semanas-linha" data-idade="${linha % 5 === 0 && (linha * 52 >= de || de === NASCEU) ? linha : ""}">`;
      for (let s = 0; s < 52; s++) {
        const i = linha * 52 + s;
        if (i < de || i > ate) { html += "<b></b>"; continue; } // semana de outro bloco: espaço vazio, mantém a coluna
        const vivida = i < AGORA;
        const classes = [i === AGORA && "agora", vivida && cores[i] && "cor", !vivida && i !== AGORA && "futuro", marcadas.get(i)].filter(Boolean).join(" ");
        const estilo = (vivida || i === AGORA) && cores[i] ? ` style="--c:${cores[i]}"` : "";
        html += `<i data-i="${i}" class="${classes}"${estilo}></i>`;
      }
      html += "</div>";
    }
    html += "</section>";
  }
  $(".semanas-grade").innerHTML = html;
}

function desenharLegenda() {
  const itens = cor === "fases"
    ? FASES.map(([nome], f) => `<li><i style="--c:${CORES[f]}"></i>${nome}</li>`)
    : periodos().map((p) => `<li><i style="--c:${p.cor}"></i>${esc(p.nome)}</li>`); // as datas já estão no título de cada bloco
  if (!itens.length) itens.push(`<li class="vazio">Nada em "${TIPOS[cor]}" ainda. Os períodos entram pelo painel, em "Vida em semanas".</li>`);
  itens.push(`<li><i class="futuro"></i>ainda não vivido</li>`, `<li><i class="agora-legenda"></i>esta semana</li>`);
  if (mostrar.size > 1 || pessoais.length) itens.push(`<li><i class="eu-legenda"></i>acontecimento</li>`);
  $(".semanas-legenda").innerHTML = itens.join("");
}

const dataBR = (t, comAno = true) => new Date(t).toLocaleDateString("pt-BR", { day: "numeric", month: "short", ...(comAno && { year: "numeric" }), timeZone: "UTC" });
const num = (n) => n.toLocaleString("pt-BR");

function desenharResumo() {
  const dias = Math.floor((HOJE - aniversario(0)) / DIA);
  const vividas = AGORA - NASCEU, total = TOTAL - NASCEU;
  $(".semanas-resumo").innerHTML = `<strong>${num(vividas)}</strong> semanas vividas · <strong>${num(dias)}</strong> dias · ${idadeEm(HOJE)} anos · ` +
    `<strong>${Math.round((vividas / total) * 100)}%</strong> de ${ANOS} anos · faltam ${num(TOTAL - AGORA)} semanas`;
}

function desenharLista() {
  const lista = todos.filter((a) => mostrar.has(a.onde));
  $(".semanas-lista").innerHTML = lista.map((a) => `<li class="o-${a.onde}"><button type="button" data-i="${indice(semanaDe(dia(a.data)))}">` +
    `<time>${dataBR(dia(a.data))}</time> ${esc(a.titulo)}</button></li>`).join("") || `<li class="vazio">Nenhum acontecimento à mostra.</li>`;
}

function abrir(i) {
  document.querySelector(".semanas-grade .escolhida")?.classList.remove("escolhida");
  const cel = document.querySelector(`.semanas-grade [data-i="${i}"]`);
  cel?.classList.add("escolhida");
  const { inicio, fim } = periodoDa(i);
  const idade = idadeEm(Math.max(fim, aniversario(0)));
  const quando = i < AGORA ? "vivida" : i === AGORA ? "esta semana" : "ainda não vivida";
  const acs = acontecimentosDa(i, mostrar);
  const painel = $(".semana-detalhe");
  painel.querySelector("div").innerHTML = `<p class="semana-cabeca"><strong>Semana ${num(i - NASCEU + 1)}</strong> · ${dataBR(inicio, false)} a ${dataBR(fim)} · ${idade} anos · ${quando}</p>` +
    (acs.length ? `<ul>${acs.map((a) => `<li class="o-${a.onde}"><strong>${esc(a.titulo)}</strong>${a.onde !== "eu" ? ` <small>${a.onde}</small>` : ""}${a.texto ? `<br>${esc(a.texto)}` : ""}</li>`).join("")}</ul>` : "");
  painel.hidden = false;
  return cel;
}

function desenhar() {
  desenharResumo();
  desenharLegenda();
  desenharGrade();
  desenharLista();
}

// ---------- eventos ----------
$(".semanas-grade").addEventListener("click", (e) => {
  const cel = e.target.closest("[data-i]");
  if (cel) abrir(Number(cel.dataset.i));
});
$(".semanas-lista").addEventListener("click", (e) => {
  const b = e.target.closest("[data-i]");
  if (b) abrir(Number(b.dataset.i))?.scrollIntoView({ block: "center", behavior: "smooth" });
});
$(".semana-detalhe .fechar").addEventListener("click", () => {
  $(".semana-detalhe").hidden = true;
  document.querySelector(".semanas-grade .escolhida")?.classList.remove("escolhida");
});
$(".semanas-cor").addEventListener("click", (e) => {
  const b = e.target.closest("[data-cor]");
  if (!b) return;
  cor = b.dataset.cor;
  document.querySelectorAll("[data-cor]").forEach((x) => x.setAttribute("aria-pressed", x === b));
  desenhar();
});
document.querySelectorAll("[data-onde]").forEach((c) => c.addEventListener("change", () => {
  c.checked ? mostrar.add(c.dataset.onde) : mostrar.delete(c.dataset.onde);
  try { localStorage.setItem("semanas-mundo", JSON.stringify([...mostrar].filter((o) => o !== "eu"))); } catch {}
  desenhar();
}));

desenhar();
