/** Normaliza texto para busca: minúsculas e sem acentos. */
export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
}

/** Busca parcial, case-insensitive e sem acentos. Códigos são tratados como texto. */
export function matchesSearch(
  haystack: string | number | null | undefined,
  needle: string,
): boolean {
  const term = normalizeSearchText(String(needle ?? "").trim());
  if (!term) return true;
  return normalizeSearchText(String(haystack ?? "")).includes(term);
}

/** Ordenação natural alfanumérica (Molde 1, 2, 9, 10, 100). */
export function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, "pt-BR", { numeric: true, sensitivity: "base" });
}
