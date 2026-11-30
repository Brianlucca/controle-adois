"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  ArrowRightLeft,
  Landmark,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Users,
} from "lucide-react";
import {
  archiveFinancialAccount,
  createAccountTransfer,
  deleteFinancialAccount,
  getAccountsOverview,
  reverseAccountTransfer,
  saveFinancialAccount,
  unarchiveFinancialAccount,
  updateFinancialAccount,
} from "@/actions/account-actions";
import { AccountFormPanel } from "@/components/accounts/account-form-panel";
import { BankBrandIcon } from "@/components/accounts/bank-brand-icon";
import { PersonalPixKeys } from "@/components/accounts/personal-pix-keys";
import { TransferFormPanel } from "@/components/accounts/transfer-form-panel";
import { Button } from "@/components/ui/button";
import { useAppFeedback } from "@/components/ui/app-feedback-provider";
import { usePreferences } from "@/contexts/preferences-context";
import { useWorkspace } from "@/contexts/workspace-context";
import { summarizeAccountBalances } from "@/lib/finance/account-balances";
import {
  formatFinancialAccountResolvedLabel,
  getFinancialAccountOwnerLabel,
} from "@/lib/finance/account-labels";
import {
  ACCOUNT_BALANCES_CHANGED_EVENT,
  ACCOUNT_BALANCES_REPAIRED_EVENT,
} from "@/lib/finance/events";
import {
  ACCOUNT_TYPE_LABELS,
  AccountFormValues,
  AccountOwnerOption,
  AccountTransfer,
  FinancialAccount,
  TransferFormValues,
} from "@/lib/finance/account-types";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function AccountsPage() {
  const { confirm } = useAppFeedback();
  const { activeWorkspace } = useWorkspace();
  const { hideValues } = usePreferences();
  const [accounts, setAccounts] = useState<FinancialAccount[]>([]);
  const [ownershipOptions, setOwnershipOptions] = useState<AccountOwnerOption[]>([]);
  const [viewerUserId, setViewerUserId] = useState("");
  const [transfers, setTransfers] = useState<AccountTransfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadedWorkspaceId, setLoadedWorkspaceId] = useState<string | undefined>();
  const [error, setError] = useState("");
  const [panel, setPanel] = useState<"account" | "transfer" | null>(null);
  const [editingAccount, setEditingAccount] =
    useState<FinancialAccount | null>(null);
  const overviewRequestSequence = useRef(0);

  const loadOverview = useCallback(async () => {
    const sequence = ++overviewRequestSequence.current;
    setLoading(true);
    setError("");
    const result = await getAccountsOverview();
    if (sequence !== overviewRequestSequence.current) return;
    if (result.success) {
      setAccounts(result.accounts);
      setTransfers(result.transfers);
      setOwnershipOptions(result.ownershipOptions);
      setViewerUserId(result.viewerUserId);
    } else {
      setError(result.error);
    }
    setLoadedWorkspaceId(activeWorkspace?.id);
    setLoading(false);
  }, [activeWorkspace?.id]);

  useEffect(() => {
    const handleBalancesRepaired = () => void loadOverview();

    window.addEventListener(
      ACCOUNT_BALANCES_REPAIRED_EVENT,
      handleBalancesRepaired,
    );
    const initialLoadTimer = window.setTimeout(() => void loadOverview(), 0);
    return () => {
      window.clearTimeout(initialLoadTimer);
      window.removeEventListener(
        ACCOUNT_BALANCES_REPAIRED_EVENT,
        handleBalancesRepaired,
      );
      overviewRequestSequence.current += 1;
    };
  }, [loadOverview]);

  const displayOwnershipOptions = useMemo(() => {
    const participants = activeWorkspace?.participants || [];
    if (!participants.length) return ownershipOptions;
    return participants
      .map((participant) => ({
        id: participant.userId,
        label: participant.displayName,
        isCurrentUser: participant.isCurrentUser,
      }))
      .sort((left, right) => Number(right.isCurrentUser) - Number(left.isCurrentUser))
      .map(({ id, label }) => ({ id, label }));
  }, [activeWorkspace?.participants, ownershipOptions]);
  const displayAccounts = useMemo(
    () =>
      accounts.map((account) => ({
        ...account,
        name: getAccountTitle(
          account,
          displayOwnershipOptions,
          viewerUserId,
        ),
      })),
    [accounts, displayOwnershipOptions, viewerUserId],
  );
  const activeAccounts = useMemo(
    () => displayAccounts.filter((account) => !account.archivedAt),
    [displayAccounts],
  );
  const archivedAccounts = useMemo(
    () => displayAccounts.filter((account) => account.archivedAt),
    [displayAccounts],
  );
  const totals = useMemo(
    () => summarizeAccountBalances(displayAccounts, viewerUserId),
    [displayAccounts, viewerUserId],
  );
  const displayValue = (value: number) =>
    hideValues ? "••••••" : formatCurrency(value);

  async function handleSaveAccount(values: AccountFormValues) {
    const result = editingAccount
      ? await updateFinancialAccount(editingAccount.id, values)
      : await saveFinancialAccount(values);
    if (result.success) {
      setPanel(null);
      setEditingAccount(null);
      await loadOverview();
      notifyAccountBalancesChanged();
    }
    return result;
  }

  function closeAccountPanel() {
    setPanel(null);
    setEditingAccount(null);
  }

  function openNewAccountPanel() {
    if (panel === "account" && !editingAccount) {
      closeAccountPanel();
      return;
    }
    setEditingAccount(null);
    setPanel("account");
  }

  function openEditAccountPanel(account: FinancialAccount) {
    setEditingAccount(account);
    setPanel("account");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleCreateTransfer(values: TransferFormValues) {
    const result = await createAccountTransfer(values);
    if (result.success) {
      setPanel(null);
      await loadOverview();
      notifyAccountBalancesChanged();
    }
    return result;
  }

  async function handleArchive(account: FinancialAccount) {
    const confirmed = await confirm({
      title: "Arquivar esta conta?",
      description: `A conta “${account.name}” sairá da visão principal, mas o histórico e o saldo continuarão preservados.`,
      confirmLabel: "Arquivar conta",
      tone: "warning",
    });
    if (!confirmed) return;
    const result = await archiveFinancialAccount(account.id);
    if (!result.success) {
      setError(
        ("error" in result && result.error) ||
          "Não foi possível arquivar a conta.",
      );
      return;
    }
    await loadOverview();
    notifyAccountBalancesChanged();
  }

  async function handleUnarchive(account: FinancialAccount) {
    const result = await unarchiveFinancialAccount(account.id);
    if (!result.success) {
      setError(
        ("error" in result && result.error) ||
          "Não foi possível desarquivar a conta.",
      );
      return;
    }
    await loadOverview();
    notifyAccountBalancesChanged();
  }

  async function handleDelete(account: FinancialAccount) {
    const confirmed = await confirm({
      title: "Excluir conta definitivamente?",
      description: `“${account.name}” será excluída. Contas com movimentações ou transferências continuam protegidas e não podem ser apagadas.`,
      confirmLabel: "Excluir conta",
      tone: "danger",
    });
    if (!confirmed) return;
    const result = await deleteFinancialAccount(account.id);
    if (!result.success) {
      setError(
        ("error" in result && result.error) ||
          "Não foi possível excluir a conta.",
      );
      return;
    }
    if (editingAccount?.id === account.id) closeAccountPanel();
    await loadOverview();
    notifyAccountBalancesChanged();
  }

  async function handleReverse(transfer: AccountTransfer) {
    const confirmed = await confirm({
      title: "Estornar transferência?",
      description:
        "O estorno será aplicado nas duas contas para manter os saldos e o histórico consistentes.",
      confirmLabel: "Estornar",
      tone: "warning",
    });
    if (!confirmed) return;
    const result = await reverseAccountTransfer(transfer.id);
    if (!result.success) {
      setError(
        ("error" in result && result.error) || "Não foi possível estornar.",
      );
      return;
    }
    await loadOverview();
    notifyAccountBalancesChanged();
  }

  return (
    <div className="space-y-6 pb-20">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="app-kicker">Nosso dinheiro</p>
          <h1 className="app-title mt-1">Bancos e contas</h1>
          <p className="mt-2 text-sm text-[#777a83]">
            Veja onde está o dinheiro de {activeWorkspace?.name || "vocês"}.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            variant="outline"
            disabled={activeAccounts.length < 2}
            onClick={() => {
              setEditingAccount(null);
              setPanel(panel === "transfer" ? null : "transfer");
            }}
            className="h-11 border-[#dcd9e4] bg-white"
          >
            <ArrowRightLeft size={17} className="mr-2" /> Transferir
          </Button>
          <Button
            onClick={openNewAccountPanel}
            className="h-11 bg-[#3767e8] text-white hover:bg-[#2854cf]"
          >
            <Plus size={17} className="mr-2" /> Nova conta
          </Button>
        </div>
      </section>

      {panel === "account" && (
        <AccountFormPanel
          key={editingAccount?.id || "new-account"}
          ownershipOptions={displayOwnershipOptions}
          viewerUserId={viewerUserId}
          initialValues={
            editingAccount
              ? {
                  name: editingAccount.name,
                  institutionName: editingAccount.institutionName,
                  type: editingAccount.type,
                  ownership: editingAccount.ownership,
                  ownerUserId: editingAccount.ownerUserId,
                  openingBalance: editingAccount.openingBalance,
                  openingBalanceDate: editingAccount.openingBalanceDate,
                }
              : undefined
          }
          onCancel={closeAccountPanel}
          onSubmit={handleSaveAccount}
        />
      )}
      {panel === "transfer" && (
        <TransferFormPanel
          accounts={activeAccounts}
          hideValues={hideValues}
          onCancel={() => setPanel(null)}
          onSubmit={handleCreateTransfer}
        />
      )}

      {error && (
        <div className="rounded-xl border border-[#f0d3cf] bg-[#fff8f6] px-4 py-3 text-sm text-[#b84e45]">
          {error}
        </div>
      )}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Summary label="Total nas contas" value={displayValue(totals.total)} featured />
        <Summary label="Seu saldo" value={displayValue(totals.mine)} />
        <Summary
          label="Outros participantes"
          value={displayValue(totals.others)}
          participantCount={totals.otherParticipantCount}
        />
        <Summary label="Compartilhado" value={displayValue(totals.joint)} />
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between">
          <div>
            <h2 className="text-base font-extrabold">Onde está o dinheiro</h2>
            <p className="mt-1 text-xs text-[#8b8d95]">
              Saldos calculados pelo saldo inicial, movimentações pagas e transferências.
            </p>
          </div>
          <span className="text-xs font-semibold text-[#8b8d95]">
            {activeAccounts.length} {activeAccounts.length === 1 ? "conta" : "contas"}
          </span>
        </div>

        {loading || loadedWorkspaceId !== activeWorkspace?.id ? (
          <div className="app-card grid min-h-56 place-items-center">
            <Loader2 className="animate-spin text-[#3767e8]" />
          </div>
        ) : activeAccounts.length ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {activeAccounts.map((account) => (
              <AccountCard
                key={account.id}
                account={account}
                displayValue={displayValue}
                ownershipLabel={getAccountOwnerLabel(
                  account,
                  displayOwnershipOptions,
                  viewerUserId,
                )}
                accountTitle={getAccountTitle(
                  account,
                  displayOwnershipOptions,
                  viewerUserId,
                )}
                onEdit={() => openEditAccountPanel(account)}
                onArchive={() => handleArchive(account)}
                onDelete={() => handleDelete(account)}
              />
            ))}
          </div>
        ) : (
          <div className="app-card px-6 py-14 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#eef3ff] text-[#3767e8]">
              <Landmark size={25} />
            </span>
            <h2 className="mt-4 text-lg font-extrabold">Cadastre a primeira conta</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#858892]">
              Comece pelo banco mais usado pelo casal e informe o saldo inicial.
            </p>
            <Button
              onClick={openNewAccountPanel}
              className="mt-5 bg-[#3767e8] text-white hover:bg-[#2854cf]"
            >
              <Plus size={16} className="mr-2" /> Criar primeira conta
            </Button>
          </div>
        )}
      </section>

      {!loading && loadedWorkspaceId === activeWorkspace?.id && (
        <PersonalPixKeys accounts={displayAccounts} />
      )}

      <section className="app-card overflow-hidden">
        <div className="app-card-header">
          <div>
            <h2>Transferências recentes</h2>
            <p>Movimentos internos não entram nas receitas ou despesas.</p>
          </div>
        </div>
        <div className="divide-y divide-[#efedf0] px-4">
          {transfers.length ? (
            transfers.slice(0, 12).map((transfer) => {
              const source = displayAccounts.find((account) => account.id === transfer.sourceAccountId);
              const destination = displayAccounts.find(
                (account) => account.id === transfer.destinationAccountId,
              );
              const sourceLabel = source
                ? formatFinancialAccountResolvedLabel(source, source.name)
                : "Conta arquivada";
              const destinationLabel = destination
                ? formatFinancialAccountResolvedLabel(
                    destination,
                    destination.name,
                  )
                : "Conta arquivada";
              return (
                <div key={transfer.id} className="flex items-center gap-3 py-4">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#eef3ff] text-[#3767e8]">
                    <ArrowRightLeft size={17} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex min-w-0 items-center gap-1.5 truncate text-sm font-bold">
                      <span className="truncate" title={sourceLabel}>
                        {sourceLabel}
                      </span>
                      <ArrowRight size={13} className="shrink-0 text-[#a2a3aa]" />
                      <span className="truncate" title={destinationLabel}>
                        {destinationLabel}
                      </span>
                    </p>
                    <p className="mt-1 truncate text-xs text-[#8b8d95]">
                      {formatDate(transfer.date)} · {transfer.description} · {transfer.responsibleName}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-extrabold">{displayValue(transfer.amount)}</p>
                    {transfer.reversedAt ? (
                      <span className="text-xs font-bold uppercase text-[#858790]">Estornada</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleReverse(transfer)}
                        className="mt-1 inline-flex items-center gap-1 text-xs font-bold uppercase text-[#b75a50] hover:text-[#963e36]"
                      >
                        <RotateCcw size={11} /> Estornar
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <p className="py-10 text-center text-sm text-[#9698a0]">
              Nenhuma transferência registrada.
            </p>
          )}
        </div>
      </section>

      {archivedAccounts.length > 0 && (
        <details className="app-card overflow-hidden">
          <summary className="cursor-pointer px-5 py-4 text-sm font-bold text-[#777a83]">
            Contas arquivadas ({archivedAccounts.length})
          </summary>
          <div className="grid gap-3 border-t border-[#efedf0] p-4 md:grid-cols-2 xl:grid-cols-3">
            {archivedAccounts.map((account) => (
              <AccountCard
                key={account.id}
                account={account}
                displayValue={displayValue}
                ownershipLabel={getAccountOwnerLabel(
                  account,
                  displayOwnershipOptions,
                  viewerUserId,
                )}
                accountTitle={getAccountTitle(
                  account,
                  displayOwnershipOptions,
                  viewerUserId,
                )}
                onUnarchive={() => handleUnarchive(account)}
                onDelete={() => handleDelete(account)}
              />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function notifyAccountBalancesChanged() {
  window.dispatchEvent(new Event(ACCOUNT_BALANCES_CHANGED_EVENT));
}

function Summary({
  label,
  value,
  featured = false,
  participantCount,
}: {
  label: string;
  value: string;
  featured?: boolean;
  participantCount?: number;
}) {
  return (
    <div
      className={`rounded-2xl border p-5 ${
        featured
          ? "border-[#d7e2ff] bg-[#eef3ff]"
          : "border-[#e4e2e5] bg-white"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-[.12em] text-[#65738a]">
          {label}
        </p>
        {participantCount !== undefined && (
          <span
            className="inline-flex items-center gap-1 rounded-full bg-[#f1f5ff] px-2 py-1 text-xs font-bold text-[#3767e8]"
            title={`${participantCount} participante${participantCount === 1 ? "" : "s"} além de você`}
          >
            <Users size={12} aria-hidden="true" /> {participantCount}
          </span>
        )}
      </div>
      <p className="mt-2 text-xl font-black tracking-tight text-[#25262c]">{value}</p>
    </div>
  );
}

function AccountCard({
  account,
  accountTitle,
  displayValue,
  ownershipLabel,
  onEdit,
  onArchive,
  onUnarchive,
  onDelete,
}: {
  account: FinancialAccount;
  accountTitle: string;
  displayValue: (value: number) => string;
  ownershipLabel: string;
  onEdit?: () => void;
  onArchive?: () => void;
  onUnarchive?: () => void;
  onDelete?: () => void;
}) {
  return (
    <article className={`app-card p-5 ${account.archivedAt ? "opacity-65" : ""}`}>
      <div className="flex items-start gap-3">
        <BankBrandIcon
          institutionName={account.institutionName}
          type={account.type}
          className="h-11 w-11"
        />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-extrabold">{accountTitle}</h3>
          <p className="mt-1 truncate text-xs text-[#8b8d95]">
            {account.institutionName || ACCOUNT_TYPE_LABELS[account.type]}
          </p>
        </div>
        {(onEdit || onArchive || onDelete) && (
          <div className="flex shrink-0 items-center gap-1">
            {onEdit && (
              <button
                type="button"
                aria-label={`Editar ${accountTitle}`}
                title="Editar conta"
                onClick={onEdit}
                className="rounded-lg p-2 text-[#777a83] hover:bg-[#f4f2f5] hover:text-[#3767e8]"
              >
                <Pencil size={15} />
              </button>
            )}
            {onArchive && (
              <button
                type="button"
                aria-label={`Arquivar ${accountTitle}`}
                title="Arquivar conta"
                onClick={onArchive}
                className="rounded-lg p-2 text-[#a0a2a9] hover:bg-[#f4f2f5] hover:text-[#5b5d65]"
              >
                <Archive size={15} />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                aria-label={`Excluir ${accountTitle}`}
                title="Excluir conta"
                onClick={onDelete}
                className="rounded-lg p-2 text-[#b84e45] hover:bg-[#fff0ef] hover:text-[#9f3f37]"
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
        )}
      </div>
      <p
        className={`mt-6 text-2xl font-black tracking-tight ${
          account.currentBalance < 0 ? "text-[#c5554b]" : "text-[#25262c]"
        }`}
      >
        {displayValue(account.currentBalance)}
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <span className="rounded-md bg-[#f3f2f4] px-2 py-1 text-xs font-bold text-[#65738a]">
          {ACCOUNT_TYPE_LABELS[account.type]}
        </span>
        <span className="rounded-md bg-[#eef3ff] px-2 py-1 text-xs font-bold text-[#3767e8]">
          {ownershipLabel}
        </span>
      </div>
      {onUnarchive && (
        <Button
          type="button"
          variant="outline"
          onClick={onUnarchive}
          className="mt-4 h-9 w-full border-[#dcd9e4] bg-white text-xs font-bold text-[#3767e8] hover:bg-[#f1f7f5]"
        >
          <ArchiveRestore size={14} className="mr-2" /> Desarquivar
        </Button>
      )}
    </article>
  );
}

function getAccountOwnerLabel(
  account: FinancialAccount,
  ownershipOptions: AccountOwnerOption[],
  viewerUserId: string,
) {
  if (!account.ownerUserId) {
    if (account.ownership === "mine") return "Você";
    if (account.ownership === "partner") return "Outro participante";
    return "Compartilhada";
  }
  if (account.ownerUserId === viewerUserId) return "Você";
  return (
    ownershipOptions.find((option) => option.id === account.ownerUserId)?.label ||
    "Participante"
  );
}

function getAccountTitle(
  account: FinancialAccount,
  ownershipOptions: AccountOwnerOption[],
  viewerUserId: string,
) {
  return getFinancialAccountOwnerLabel(
    account,
    ownershipOptions.map((option) => ({
      userId: option.id,
      displayName: option.label,
      isCurrentUser: option.id === viewerUserId,
    })),
  );
}
