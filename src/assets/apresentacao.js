// Modo apresentação da Cápsula: uma tela por vez. Avança com clique, seta, espaço ou controle de slides (PageDown).
const dialogo = document.querySelector(".ap");
const palco = dialogo.querySelector(".ap-palco");
const telas = [...dialogo.querySelectorAll(".ap-tela")];
const passosDe = (tela) => Math.max(0, ...[...tela.querySelectorAll("[data-passo]")].map((e) => Number(e.dataset.passo)));
let atual = 0, passo = 0;

function mostrar(n, p = 0) {
  atual = n;
  passo = p;
  telas.forEach((t, i) => (t.hidden = i !== n));
  telas[n].querySelectorAll("[data-passo]").forEach((e) => e.classList.toggle("oculto", Number(e.dataset.passo) > p));
  // as fotos desta tela e da próxima carregam antes de aparecer
  for (const t of [telas[n], telas[n + 1]]) t?.querySelectorAll("img").forEach((img) => (img.loading = "eager"));
  dialogo.querySelector(".ap-posicao").textContent = `tela ${n + 1} de ${telas.length}`;
  dialogo.querySelector(".ap-voltar").disabled = n === 0 && p === 0;
  dialogo.querySelector(".ap-avancar").disabled = n === telas.length - 1 && p >= passosDe(telas[n]);
}
function avancar() {
  if (passo < passosDe(telas[atual])) mostrar(atual, passo + 1);
  else if (atual < telas.length - 1) mostrar(atual + 1);
}
function voltar() {
  if (passo > 0) mostrar(atual, passo - 1);
  else if (atual > 0) mostrar(atual - 1, passosDe(telas[atual - 1]));
}

// fotos lado a lado com a mesma altura: a largura de cada uma segue a proporção da imagem
dialogo.querySelectorAll(".ap-fila").forEach((linha) => {
  let soma = 0;
  for (const figura of linha.children) {
    const img = figura.querySelector("img");
    const proporcao = img.getAttribute("width") / img.getAttribute("height") || 1;
    figura.style.setProperty("--p", proporcao);
    soma += proporcao;
  }
  linha.style.setProperty("--soma", soma);
});

// ---------- abrir e fechar ----------
document.querySelector(".ap-abrir")?.addEventListener("click", () => {
  mostrar(0);
  dialogo.showModal();
  palco.requestFullscreen?.().catch(() => {}); // sem tela cheia (iPhone), a apresentação ocupa a janela
});
dialogo.querySelector(".ap-fechar").addEventListener("click", () => dialogo.close());
dialogo.addEventListener("close", () => document.fullscreenElement && document.exitFullscreen());
document.addEventListener("fullscreenchange", () => !document.fullscreenElement && dialogo.open && dialogo.close()); // Esc sai de tudo de uma vez

// ---------- avançar e voltar ----------
dialogo.querySelector(".ap-avancar").addEventListener("click", avancar);
dialogo.querySelector(".ap-voltar").addEventListener("click", voltar);
dialogo.querySelector(".ap-telas").addEventListener("click", (e) => !e.target.closest("button, .ap-votacao") && avancar());
dialogo.addEventListener("keydown", (e) => {
  if ((e.key === " " || e.key === "Enter") && e.target.closest("button")) return; // o botão em foco cuida da tecla
  const acao = { ArrowRight: avancar, PageDown: avancar, " ": avancar, Enter: avancar, ArrowLeft: voltar, PageUp: voltar }[e.key];
  if (acao) { e.preventDefault(); acao(); }
});

// ---------- votação: fica só nesta aba, para não sumir se a página recarregar ----------
dialogo.querySelectorAll(".ap-votacao").forEach((tela) => {
  const linhas = [...tela.querySelectorAll("li")];
  const chave = "votos-" + location.pathname;
  let votos = {};
  try { votos = JSON.parse(sessionStorage.getItem(chave)) ?? {}; } catch {}
  const nome = (li) => li.querySelector("span").textContent;
  const desenhar = () => {
    const maior = Math.max(1, ...linhas.map((li) => votos[nome(li)] ?? 0));
    linhas.forEach((li) => {
      const n = votos[nome(li)] ?? 0;
      li.querySelector("b").textContent = n;
      li.querySelector("i").style.width = (n / maior) * 100 + "%";
      li.querySelector(".ap-menos").disabled = !n;
    });
  };
  tela.addEventListener("click", (e) => {
    const botao = e.target.closest(".ap-voto, .ap-menos");
    if (!botao) return;
    const n = nome(botao.closest("li"));
    votos[n] = Math.max(0, (votos[n] ?? 0) + (botao.classList.contains("ap-voto") ? 1 : -1));
    try { sessionStorage.setItem(chave, JSON.stringify(votos)); } catch {}
    desenhar();
  });
  desenhar();
});
