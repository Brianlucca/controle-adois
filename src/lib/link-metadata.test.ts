import { describe, expect, it } from "vitest";
import { extractLinkMetadataFromHtml } from "./link-metadata";

describe("extractLinkMetadataFromHtml", () => {
  it("extracts Open Graph product metadata and resolves relative images", () => {
    const result = extractLinkMetadataFromHtml(
      `
        <html>
          <head>
            <meta content="Loja Exemplo" property="og:site_name">
            <meta property="og:title" content="Placa de V&#237;deo &amp; Acessórios">
            <meta property="og:image" content="/images/produto.jpg">
          </head>
        </html>
      `,
      "https://loja.example/produto/123",
    );

    expect(result).toEqual({
      title: "Placa de Vídeo & Acessórios",
      imageUrl: "https://loja.example/images/produto.jpg",
      siteName: "Loja Exemplo",
    });
  });

  it("falls back to the page title and ignores unsafe image protocols", () => {
    const result = extractLinkMetadataFromHtml(
      `
        <head>
          <title>  Monitor Gamer  </title>
          <meta name="twitter:image" content="javascript:alert(1)">
        </head>
      `,
      "https://loja.example/monitor",
    );

    expect(result).toEqual({
      title: "Monitor Gamer",
      imageUrl: null,
      siteName: null,
    });
  });
});
