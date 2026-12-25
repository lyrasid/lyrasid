// Cápsula do ano: carrossel de fotos por mês, escolhas (gráfico, prateleira, mapa), dias do ano e carta lacrada.
const DIA = 864e5;
const hoje = new Date();
const HOJE = Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());

// ---------- carrossel: a rolagem é a do navegador (scroll-snap); aqui só as setas, os meses e o contador ----------
const trilho = document.querySelector(".capsula-trilho");
if (trilho?.children.length) {
  const carrossel = trilho.parentElement;
  const fotos = [...trilho.children];
  const botoes = [...document.querySelectorAll(".capsula-meses button")];
  const posicao = carrossel.querySelector(".capsula-posicao");
  let atual = 0, indo = false, espera;

  const mostrar = (i) => {
    atual = i;
    const foto = fotos[i], doMes = fotos.filter((f) => f.dataset.mes === foto.dataset.mes);
    posicao.textContent = `${foto.dataset.nome} · foto ${doMes.indexOf(foto) + 1} de ${doMes.length}`;
    botoes.forEach((b) => b.setAttribute("aria-pressed", b.dataset.mes === foto.dataset.mes));
    // as setas encostam na foto: a largura dela na tela sai da proporção (o quadro tem altura fixa)
    const img = foto.querySelector("img");
    carrossel.style.setProperty("--foto", Math.round((440 * img.getAttribute("width")) / img.getAttribute("height")) + "px");
    // a vizinha já fica carregada quando a seta for clicada
    for (const n of [i, i + 1, i - 1]) fotos.at(n % fotos.length).querySelector("img").loading = "eager";
  };
  const ir = (i, suave) => {
    const alvo = (i + fotos.length) % fotos.length;
    indo = true;
    mostrar(alvo);
    trilho.scrollTo({ left: alvo * trilho.clientWidth, behavior: suave ? "smooth" : "instant" });
    clearTimeout(espera);
    espera = setTimeout(() => (indo = false), suave ? 600 : 60);
  };
  const calmo = matchMedia("(prefers-reduced-motion: reduce)");
  const passo = (n) => ir(atual + n, !calmo.matches && fotos[atual + n]);

  carrossel.querySelectorAll(".capsula-seta").forEach((b) => b.addEventListener("click", () => passo(Number(b.dataset.passo))));
  trilho.addEventListener("keydown", (e) => {
    const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (n) { e.preventDefault(); passo(n); }
  });
  trilho.addEventListener("scroll", () => {
    const i = Math.round(trilho.scrollLeft / trilho.clientWidth);
    if (!indo && i !== atual && fotos[i]) mostrar(i);
  }, { passive: true });
  botoes.forEach((b) => b.addEventListener("click", () => {
    const i = fotos.findIndex((f) => f.dataset.mes === b.dataset.mes);
    if (i >= 0) ir(i);
  }));
  new ResizeObserver(() => ir(atual)).observe(trilho);
}

// ---------- escolhas: um botão [data-item] mostra o [data-painel] de mesmo nome ----------
document.querySelectorAll("[data-escolha]").forEach((area) =>
  area.addEventListener("click", (e) => {
    const item = e.target.closest("[data-item]")?.dataset.item;
    if (item === undefined) return;
    area.querySelectorAll("[data-item]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.item === item));
    area.querySelectorAll("[data-painel]").forEach((p) => (p.hidden = p.dataset.painel !== item));
  })
);

// ---------- quanto do ano já passou ----------
const progresso = document.querySelector(".capsula-progresso");
if (progresso) {
  const ano = Number(progresso.dataset.ano);
  const total = (Date.UTC(ano + 1, 0, 1) - Date.UTC(ano, 0, 1)) / DIA;
  const dias = Math.max(0, Math.min(total, (HOJE - Date.UTC(ano, 0, 1)) / DIA + 1));
  progresso.querySelector("p").textContent = `SAVE ${ano} · ${dias} de ${total} dias`;
  progresso.querySelector("i").style.width = (dias / total) * 100 + "%";
}

// ---------- carta lacrada ----------
const carta = document.querySelector(".capsula-carta");
carta?.querySelector("button").addEventListener("click", () => {
  const dias = Math.round((Date.parse(carta.dataset.abrir) - HOJE) / DIA);
  carta.querySelector(".capsula-aviso").textContent =
    dias > 0 ? `Ainda não! ${dias === 1 ? "Falta 1 dia" : `Faltam ${dias} dias`}.` : "Chegou o dia! A carta aparece aqui na próxima publicação do site.";
});
