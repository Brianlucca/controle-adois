export interface LinkMetadata {
  title: string | null;
  imageUrl: string | null;
  siteName: string | null;
}

const META_TAG_PATTERN = /<meta\s+[^>]*>/gi;
const ATTRIBUTE_PATTERN = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;

export function extractLinkMetadataFromHtml(
  html: string,
  pageUrl: string,
): LinkMetadata {
  const metadata = new Map<string, string>();

  for (const tag of html.match(META_TAG_PATTERN) || []) {
    const attributes = new Map<string, string>();
    for (const match of tag.matchAll(ATTRIBUTE_PATTERN)) {
      attributes.set(
        match[1].toLowerCase(),
        decodeHtmlEntities(match[2] ?? match[3] ?? match[4] ?? ""),
      );
    }
    const key = (attributes.get("property") || attributes.get("name"))
      ?.trim()
      .toLowerCase();
    const content = attributes.get("content")?.trim();
    if (key && content && !metadata.has(key)) metadata.set(key, content);
  }

  const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "";
  const title = cleanText(
    metadata.get("og:title") ||
      metadata.get("twitter:title") ||
      titleTag.replace(/<[^>]+>/g, " "),
    180,
  );
  const siteName = cleanText(metadata.get("og:site_name") || "", 100);
  const rawImage =
    metadata.get("og:image:secure_url") ||
    metadata.get("og:image") ||
    metadata.get("twitter:image") ||
    metadata.get("twitter:image:src") ||
    "";

  return {
    title,
    imageUrl: toAbsoluteHttpUrl(rawImage, pageUrl),
    siteName,
  };
}

function cleanText(value: string, maxLength: number) {
  const cleaned = decodeHtmlEntities(value)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned ? cleaned.slice(0, maxLength) : null;
}

function toAbsoluteHttpUrl(value: string, pageUrl: string) {
  if (!value) return null;
  try {
    const url = new URL(decodeHtmlEntities(value), pageUrl);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    const normalized = url.toString();
    return normalized.length <= 1_000 ? normalized : null;
  } catch {
    return null;
  }
}

function decodeHtmlEntities(value: string) {
  return value.replace(
    /&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi,
    (entity, code: string) => {
      const normalized = code.toLowerCase();
      if (normalized.startsWith("#x")) {
        return String.fromCodePoint(Number.parseInt(normalized.slice(2), 16));
      }
      if (normalized.startsWith("#")) {
        return String.fromCodePoint(Number.parseInt(normalized.slice(1), 10));
      }
      return {
        amp: "&",
        quot: '"',
        apos: "'",
        lt: "<",
        gt: ">",
        nbsp: " ",
      }[normalized] || entity;
    },
  );
}
