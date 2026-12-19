import fs from "node:fs";

// Biblioteca da Steam: src/_data/jogos.csv, uma linha por jogo, colunas separadas por ";".
// Chaves curtas porque o JSON inteiro vai embutido na página /jogos/.
//   n nome · h tem história (Sim/Parcial/Não/?) · d horas para zerar (ou null) · f faixa de duração
//   s status · j horas jogadas · c "começar por aqui" · t tipo · m modo · q confiança da estimativa · o sites de onde veio a duração
export default () => {
  const [cabecalho, ...linhas] = fs.readFileSync("src/_data/jogos.csv", "utf8").trim().split(/\r?\n/);
  const colunas = cabecalho.split(";");
  const numero = (v) => (v === "" ? null : Number(v.replace(",", ".")));
  return linhas
    .filter((linha) => linha.trim())
    .map((linha) => {
      const c = Object.fromEntries(linha.split(";").map((v, i) => [colunas[i], v.trim()]));
      return { n: c.jogo, h: c.historia, d: numero(c.horas), f: c.faixa, s: c.status, j: numero(c.jogadas) ?? 0, c: c.comecar === "Sim", t: c.tipo, m: c.modo, q: c.confianca, o: c.fonte ?? "" };
    });
};
