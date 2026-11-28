import { describe, expect, it } from "vitest";
import { normalizePixKey, PersonalPixKeyInputSchema } from "./pix-keys";

describe("chaves Pix pessoais", () => {
  it("normaliza telefone brasileiro", () => {
    expect(normalizePixKey("(71) 99999-9999", "phone")).toBe("+5571999999999");
  });

  it("normaliza e-mail", () => {
    expect(normalizePixKey("  Pessoa@Exemplo.com ", "email")).toBe("pessoa@exemplo.com");
  });

  it("exige uma conta vinculada", () => {
    const result = PersonalPixKeyInputSchema.safeParse({
      label: "Chave principal",
      keyValue: "pessoa@exemplo.com",
      keyType: "email",
      accountId: "",
    });
    expect(result.success).toBe(false);
  });
});
