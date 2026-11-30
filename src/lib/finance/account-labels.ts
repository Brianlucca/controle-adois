import type { FinancialAccountOption } from "@/lib/finance/account-types";
import {
  formatPersonDisplayName,
  getPersonFirstName,
} from "@/lib/identity/display-name";

export interface AccountLabelParticipant {
  userId: string;
  displayName: string;
  isCurrentUser?: boolean;
}

export function formatFinancialAccountParticipantNames(
  participants: AccountLabelParticipant[],
  ownerUserId?: string | null,
) {
  const selectedParticipants = ownerUserId
    ? participants.filter((participant) => participant.userId === ownerUserId)
    : participants;
  const uniqueParticipants = Array.from(
    new Map(
      selectedParticipants.map((participant) => [
        participant.userId,
        participant,
      ]),
    ).values(),
  );
  const firstNames = uniqueParticipants.map((participant) =>
    getPersonFirstName(participant.displayName),
  );
  const normalizedFirstNames = firstNames.map((name) =>
    name.toLocaleLowerCase("pt-BR"),
  );
  const duplicateNames = new Set(
    normalizedFirstNames.filter(
      (name, index) => name && normalizedFirstNames.indexOf(name) !== index,
    ),
  );
  const names = uniqueParticipants
    .map((participant, index) => {
      const firstName = firstNames[index];
      if (!firstName) return "";
      return duplicateNames.has(normalizedFirstNames[index])
        ? formatPersonDisplayName(participant.displayName)
        : firstName;
    })
    .filter(Boolean);

  if (names.length < 2) return names[0] || (ownerUserId ? "Participante" : "Nossa");
  if (names.length === 2) return `${names[0]} e ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} e ${names.at(-1)}`;
}

export function getFinancialAccountInstitutionLabel(
  account: FinancialAccountOption,
) {
  return account.institutionName.trim() || account.name.trim() || "Conta";
}

export function getFinancialAccountOwnerLabel(
  account: FinancialAccountOption,
  participants: AccountLabelParticipant[],
) {
  if (account.ownership === "joint") {
    return formatFinancialAccountParticipantNames(participants);
  }

  const exactOwner = participants.find(
    (participant) => participant.userId === account.ownerUserId,
  );
  const ownershipOwner =
    account.ownership === "mine"
      ? participants.find((participant) => participant.isCurrentUser)
      : participants.find((participant) => !participant.isCurrentUser);
  const owner = exactOwner || ownershipOwner;
  const firstName = getPersonFirstName(owner?.displayName || "");
  if (firstName) return firstName;
  return account.ownership === "mine" ? "Minha" : "Do parceiro";
}

export function formatFinancialAccountLabel(
  account: FinancialAccountOption,
  participants: AccountLabelParticipant[],
) {
  const owner = getFinancialAccountOwnerLabel(account, participants);
  return formatFinancialAccountResolvedLabel(account, owner);
}

export function formatFinancialAccountResolvedLabel(
  account: FinancialAccountOption,
  owner: string,
) {
  const institution = getFinancialAccountInstitutionLabel(account);
  return institution.localeCompare(owner, "pt-BR", { sensitivity: "base" }) === 0
    ? institution
    : `${institution} — ${owner}`;
}
