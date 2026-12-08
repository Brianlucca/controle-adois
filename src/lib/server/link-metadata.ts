import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import {
  extractLinkMetadataFromHtml,
  type LinkMetadata,
} from "@/lib/link-metadata";

const EMPTY_METADATA: LinkMetadata = {
  title: null,
  imageUrl: null,
  siteName: null,
};
const MAX_REDIRECTS = 3;
const MAX_HTML_BYTES = 512 * 1024;
const REQUEST_TIMEOUT_MS = 5_000;

export async function fetchLinkMetadata(rawUrl: string): Promise<LinkMetadata> {
  try {
    let currentUrl = new URL(rawUrl);

    for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount += 1) {
      await assertPublicHttpUrl(currentUrl);
      const response = await fetch(currentUrl, {
        cache: "no-store",
        redirect: "manual",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: {
          Accept: "text/html,application/xhtml+xml",
          "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.7",
          "User-Agent":
            "Mozilla/5.0 (compatible; ControleADoisLinkPreview/1.0)",
        },
      });

      if (isRedirect(response.status)) {
        const location = response.headers.get("location");
        if (!location || redirectCount === MAX_REDIRECTS) return EMPTY_METADATA;
        currentUrl = new URL(location, currentUrl);
        continue;
      }
      if (!response.ok) return EMPTY_METADATA;

      const contentType = response.headers.get("content-type")?.toLowerCase() || "";
      if (!contentType.includes("text/html") && !contentType.includes("application/xhtml+xml")) {
        return EMPTY_METADATA;
      }
      const declaredLength = Number(response.headers.get("content-length") || 0);
      if (declaredLength > MAX_HTML_BYTES) return EMPTY_METADATA;

      const html = await readLimitedHtml(response);
      const metadata = extractLinkMetadataFromHtml(html, currentUrl.toString());
      if (metadata.imageUrl) {
        try {
          await assertPublicHttpUrl(new URL(metadata.imageUrl));
        } catch {
          metadata.imageUrl = null;
        }
      }
      return metadata;
    }
  } catch (error) {
    console.warn("goal_link_metadata_failed", {
      message: error instanceof Error ? error.message : "unknown_error",
    });
  }

  return EMPTY_METADATA;
}

async function readLimitedHtml(response: Response) {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let byteCount = 0;
  let html = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    byteCount += value.byteLength;
    if (byteCount > MAX_HTML_BYTES) {
      await reader.cancel();
      break;
    }
    html += decoder.decode(value, { stream: true });
    if (/<\/head\s*>/i.test(html)) {
      await reader.cancel();
      break;
    }
  }

  return html + decoder.decode();
}

async function assertPublicHttpUrl(url: URL) {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("unsupported_protocol");
  }
  if (url.username || url.password) throw new Error("url_credentials_not_allowed");

  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  if (
    !hostname ||
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new Error("private_hostname");
  }

  const directIpVersion = isIP(hostname);
  if (directIpVersion) {
    if (!isPublicIpAddress(hostname)) throw new Error("private_ip_address");
    return;
  }

  const addresses = await lookup(hostname, { all: true, verbatim: true });
  if (!addresses.length || addresses.some(({ address }) => !isPublicIpAddress(address))) {
    throw new Error("private_dns_address");
  }
}

export function isPublicIpAddress(address: string) {
  const version = isIP(address);
  if (version === 4) return isPublicIpv4(address);
  if (version !== 6) return false;

  const normalized = address.toLowerCase();
  const mappedIpv4 = normalized.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)?.[1];
  if (mappedIpv4) return isPublicIpv4(mappedIpv4);
  return !(
    normalized === "::" ||
    normalized === "::1" ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd") ||
    /^fe[89ab]/.test(normalized) ||
    normalized.startsWith("ff") ||
    normalized.startsWith("2001:db8")
  );
}

function isPublicIpv4(address: string) {
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return false;
  }
  const [first, second, third] = parts;
  if (first === 0 || first === 10 || first === 127 || first >= 224) return false;
  if (first === 100 && second >= 64 && second <= 127) return false;
  if (first === 169 && second === 254) return false;
  if (first === 172 && second >= 16 && second <= 31) return false;
  if (first === 192 && second === 168) return false;
  if (first === 192 && second === 0 && third === 0) return false;
  if (first === 192 && second === 0 && third === 2) return false;
  if (first === 198 && (second === 18 || second === 19)) return false;
  if (first === 198 && second === 51 && third === 100) return false;
  if (first === 203 && second === 0 && third === 113) return false;
  return true;
}

function isRedirect(status: number) {
  return [301, 302, 303, 307, 308].includes(status);
}
