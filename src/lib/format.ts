export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export function formatSize(bytes: number): string {
  const mb = bytes / 1024 / 1024;
  return mb >= 1024
    ? `${(mb / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} GB`
    : `${mb.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
}

/** Lowercase without accents, so that "cancao" finds "Canção". */
export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

export function countTracks(count: number): string {
  return `${count.toLocaleString("pt-BR")} ${count === 1 ? "faixa" : "faixas"}`;
}

export const countPending = (count: number) =>
  `${count.toLocaleString("pt-BR")} ${count === 1 ? "pendente" : "pendentes"}`;
