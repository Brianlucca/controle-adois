import { describe, expect, it } from "vitest";
import {
  formatFinancialAccountLabel,
  getFinancialAccountOwnerLabel,
} from "./account-labels";

const participants = [
  { userId: "brian", displayName: "Brian Silva", isCurrentUser: true },
  { userId: "maria", displayName: "Maria Souza", isCurrentUser: false },
];

describe("financial account labels", () => {
  it("combines the institution and the exact owner", () => {
    expect(
      formatFinancialAccountLabel(
        {
          id: "itau",
          name: "Conta principal",
          institutionName: "Itaú",
          type: "checking",
          ownership: "mine",
          ownerUserId: "brian",
        },
        participants,
      ),
    ).toBe("Itaú — Brian");
  });

  it("identifies partner and joint accounts", () => {
    const partner = {
      id: "nu",
      name: "Conta digital",
      institutionName: "Nubank",
      type: "checking" as const,
      ownership: "partner" as const,
      ownerUserId: "maria",
    };
    expect(getFinancialAccountOwnerLabel(partner, participants)).toBe("Maria");
    expect(formatFinancialAccountLabel(partner, participants)).toBe(
      "Nubank — Maria",
    );
    expect(
      formatFinancialAccountLabel(
        { ...partner, id: "joint", ownership: "joint", ownerUserId: null },
        participants,
      ),
    ).toBe("Nubank — Brian e Maria");
  });

  it("uses full names when first names would make the owners ambiguous", () => {
    expect(
      getFinancialAccountOwnerLabel(
        {
          id: "joint",
          name: "Nossa",
          institutionName: "Banco",
          type: "checking",
          ownership: "joint",
          ownerUserId: null,
        },
        [
          { userId: "one", displayName: "Alex Silva", isCurrentUser: true },
          { userId: "two", displayName: "Alex Souza", isCurrentUser: false },
        ],
      ),
    ).toBe("Alex Silva e Alex Souza");
  });

  it("avoids duplicated labels", () => {
    expect(
      formatFinancialAccountLabel(
        {
          id: "legacy",
          name: "Brian",
          institutionName: "",
          type: "cash",
          ownership: "mine",
          ownerUserId: "brian",
        },
        participants,
      ),
    ).toBe("Brian");
  });

  it("never exposes an email as the account owner label", () => {
    expect(
      getFinancialAccountOwnerLabel(
        {
          id: "joint",
          name: "Nossa",
          institutionName: "Sicoob",
          type: "checking",
          ownership: "joint",
          ownerUserId: null,
        },
        [
          { userId: "one", displayName: "brian@email.com", isCurrentUser: true },
          {
            userId: "two",
            displayName: "larissa.silva.3005@email.com",
            isCurrentUser: false,
          },
        ],
      ),
    ).toBe("Brian e Larissa");
  });
});
