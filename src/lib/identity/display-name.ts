export function formatPersonDisplayName(
  value: string | null | undefined,
  fallback = "Participante",
) {
  const raw = value?.trim();
  if (!raw) return fallback;

  const withoutDomain = raw.includes("@") ? raw.split("@")[0] : raw;
  const withoutNumericSuffix = withoutDomain.replace(/[._-]+\d+$/, "");
  const separated = withoutNumericSuffix.replace(/[._-]+/g, " ").trim();
  if (!separated) return fallback;

  return separated
    .split(/\s+/)
    .map((part) => {
      if (!part) return "";
      if (/[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ]/.test(part.slice(1))) return part;
      return `${part.charAt(0).toLocaleUpperCase("pt-BR")}${part
        .slice(1)
        .toLocaleLowerCase("pt-BR")}`;
    })
    .filter(Boolean)
    .join(" ");
}

export function getPersonFirstName(
  value: string | null | undefined,
  fallback = "",
) {
  return formatPersonDisplayName(value, fallback).split(/\s+/)[0] || fallback;
}
