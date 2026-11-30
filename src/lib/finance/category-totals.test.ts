import { describe, expect, it } from "vitest";
import { groupCategoryTotals } from "./category-totals";

describe("category totals", () => {
  it("keeps visible categories and combines only the remaining values", () => {
    expect(
      groupCategoryTotals(
        [
          { name: "Moradia", value: 1_000 },
          { name: "Mercado", value: 800 },
          { name: "Transporte", value: 600 },
          { name: "Alimentação", value: 500 },
        ],
        3,
      ),
    ).toEqual([
      { name: "Moradia", value: 1_000 },
      { name: "Mercado", value: 800 },
      { name: "Transporte", value: 600 },
      { name: "Demais categorias", value: 500 },
    ]);
  });

  it("does not create a remainder when every category is visible", () => {
    expect(
      groupCategoryTotals(
        [
          { name: "Alimentação", value: 300 },
          { name: "Outros", value: 100 },
        ],
        5,
      ),
    ).toEqual([
      { name: "Alimentação", value: 300 },
      { name: "Outros", value: 100 },
    ]);
  });
});
