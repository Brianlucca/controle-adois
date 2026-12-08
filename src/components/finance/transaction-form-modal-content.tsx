import {
  Dispatch,
  FormEvent,
  SetStateAction,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  CircleDollarSign,
  Landmark,
  Plus,
  ReceiptText,
  Repeat2,
  Save,
  Scale,
  Target,
  UserRound,
  UsersRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BankBrandIcon } from "@/components/accounts/bank-brand-icon";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { WorkspaceParticipant } from "@/contexts/workspace-context";
import {
  moneyToCents,
  splitCentsEqually,
} from "@/lib/finance/expense-splits";
import type { FinancialAccountOption } from "@/lib/finance/account-types";
import {
  formatFinancialAccountLabel,
  getFinancialAccountInstitutionLabel,
  getFinancialAccountOwnerLabel,
} from "@/lib/finance/account-labels";
import { TransactionFormData, TransactionStatus } from "@/lib/types";
import {
  calculateGoalExpenseImpact,
  type GoalFundingGuidance,
} from "@/lib/finance/goals";
import { formatCurrency, formatDate } from "@/lib/utils";

interface TransactionFormModalContentProps {
  categories: string[];
  accountOptions: FinancialAccountOption[];
  accountOptionsLoading: boolean;
  participants: WorkspaceParticipant[];
  formData: TransactionFormData;
  isEditing: boolean;
  goalFundingGuidance: GoalFundingGuidance;
  hideValues: boolean;
  onFormDataChange: Dispatch<SetStateAction<TransactionFormData>>;
  onCancelEdit: () => void;
  onSubmit: (event: FormEvent) => void;
}

export function TransactionFormModalContent({
  categories,
  accountOptions,
  accountOptionsLoading,
  participants,
  formData,
  isEditing,
  goalFundingGuidance,
  hideValues,
  onFormDataChange,
  onCancelEdit,
  onSubmit,
}: TransactionFormModalContentProps) {
  const updateForm = (patch: Partial<TransactionFormData>) => {
    onFormDataChange((current) => ({ ...current, ...patch }));
  };

  const selectAccount = (accountId: string) => {
    const account = accountOptions.find((option) => option.id === accountId);
    const currentUserId =
      participants.find((participant) => participant.isCurrentUser)?.userId ||
      participants[0]?.userId ||
      "";
    updateForm({
      accountId,
      fundingSource: account?.ownership === "joint" ? "joint" : "participant",
      paidByUserId:
        account?.ownership === "joint"
          ? undefined
          : account?.ownerUserId || formData.paidByUserId || currentUserId,
    });
  };

  const selectedAccount = accountOptions.find(
    (account) => account.id === formData.accountId,
  );
  const currentParticipant =
    participants.find((participant) => participant.isCurrentUser) ||
    participants[0];
  const isSharedExpense = formData.scope === "shared";
  const expenseBeneficiaryId = formData.beneficiaryUserIds?.[0];
  const selectExpenseOwner = (userId?: string) => {
    if (userId) {
      updateForm({
        scope: "individual",
        beneficiaryUserIds: [userId],
        splitMethod: "equal",
        shares: [],
      });
      return;
    }
    updateForm({
      scope: "shared",
      beneficiaryUserIds: participants.map((participant) => participant.userId),
      splitMethod: "equal",
      shares: [],
    });
  };
  const statusLabel =
    formData.status === "paid"
      ? formData.type === "income"
        ? "Recebido"
        : "Pago"
      : formData.type === "income"
        ? "A receber"
        : "A pagar";
  const detailsSummary = [
    formatDate(formData.dueDate),
    formData.category,
    (selectedAccount
      ? formatFinancialAccountLabel(selectedAccount, participants)
      : undefined) ||
      (accountOptionsLoading ? "Carregando contas…" : "Sem conta"),
    statusLabel,
  ].join(" · ");

  return (
    <form
      onSubmit={onSubmit}
      onKeyDown={(event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.requestSubmit();
        }
      }}
      className="space-y-3 text-[#0f1f36]"
    >
      <div
        className="grid grid-cols-2 gap-1 rounded-xl bg-[#f1f4f9] p-1"
        aria-label="Tipo da movimentação"
      >
        <button
          type="button"
          aria-pressed={formData.type === "income"}
          onClick={() =>
            updateForm({
              type: "income",
              isRecurrent: false,
              recurrenceMonths: 12,
            })
          }
          className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-bold transition ${
            formData.type === "income"
              ? "bg-white text-[#187653] shadow-sm"
              : "text-[#718096] hover:text-[#31443b]"
          }`}
        >
          <CircleDollarSign size={17} /> Entrada
        </button>
        <button
          type="button"
          aria-pressed={formData.type === "expense"}
          onClick={() => updateForm({ type: "expense" })}
          className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-bold transition ${
            formData.type === "expense"
              ? "bg-white text-[#bd4f43] shadow-sm"
              : "text-[#718096] hover:text-[#31443b]"
          }`}
        >
          <ReceiptText size={17} /> Saída
        </button>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_8rem] gap-2 sm:grid-cols-[minmax(0,1fr)_10rem]">
        <label>
          <span className="sr-only">Descrição</span>
          <Input
            autoFocus
            aria-label="Descrição"
            placeholder={formData.type === "income" ? "De onde veio?" : "Onde você gastou?"}
            value={formData.description}
            onChange={(event) => updateForm({ description: event.target.value })}
            required
            className="h-12 bg-white text-base"
          />
        </label>
        <label>
          <span className="sr-only">Valor</span>
          <CurrencyInput
            aria-label="Valor"
            placeholder="R$ 0,00"
            value={formData.amount}
            onValueChange={(amount) => updateForm({ amount })}
            required
            className="h-12 bg-white text-right font-mono text-lg font-bold text-[#0f1f36]"
          />
        </label>
      </div>

      {!isEditing &&
        formData.type === "expense" &&
        goalFundingGuidance.monthlyNeedCents > 0 && (
          <GoalExpenseAwareness
            guidance={goalFundingGuidance}
            expenseCents={moneyToCents(Number(formData.amount || 0))}
            hideValues={hideValues}
            recurrenceCount={formData.isRecurrent ? formData.recurrenceMonths : 1}
          />
        )}

      {formData.type === "expense" && (
        <div className="flex min-w-0 items-center gap-2 overflow-x-auto rounded-xl border border-[#e2e7ef] bg-[#f8fafd] p-2">
          <span className="shrink-0 pl-1 text-xs font-semibold text-[#65738a]">
            Despesa de
          </span>
          {participants.map((participant) => {
            const selected =
              !isSharedExpense && expenseBeneficiaryId === participant.userId;
            return (
              <button
                key={participant.userId}
                type="button"
                aria-pressed={selected}
                onClick={() => selectExpenseOwner(participant.userId)}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition ${
                  selected
                    ? "border-[#3767e8] bg-white text-[#2854cf] shadow-sm"
                    : "border-transparent text-[#65738a] hover:bg-white"
                }`}
              >
                <UserRound size={14} />
                {participant.displayName.split(" ")[0] ||
                  (participant.userId === currentParticipant?.userId
                    ? "Você"
                    : "Seu par")}
              </button>
            );
          })}
          {participants.length > 1 ? (
            <button
              type="button"
              aria-pressed={isSharedExpense}
              onClick={() => selectExpenseOwner()}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition ${
                isSharedExpense
                  ? "border-[#3767e8] bg-white text-[#2854cf] shadow-sm"
                  : "border-transparent text-[#65738a] hover:bg-white"
              }`}
            >
              <UsersRound size={14} /> Nosso
            </button>
          ) : (
            <Link
              href="/dashboard/workspace"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-dashed border-[#b8c6d8] bg-white px-3 text-xs font-bold text-[#3767e8]"
            >
              <UsersRound size={14} /> Adicionar pessoa
            </Link>
          )}
        </div>
      )}

      {formData.type === "expense" && participants.length > 1 && (
        <ExpenseAllocationPanel
          accountOptions={accountOptions}
          participants={participants}
          formData={formData}
          updateForm={updateForm}
        />
      )}

      <details className="group rounded-xl border border-[#e2e7ef] bg-white">
        <summary className="flex cursor-pointer list-none items-center gap-3 px-3.5 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3767e8]/20 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-[#132743]">
              Revisar detalhes
            </span>
            <span className="mt-0.5 block truncate text-xs text-[#718096]">
              {detailsSummary}
            </span>
          </span>
          <ChevronDown
            size={18}
            className="shrink-0 text-[#718096] transition-transform group-open:rotate-180"
          />
        </summary>

        <div className="grid items-start gap-3 border-t border-[#edf0f5] bg-[#f8fafd] p-3.5 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#5e6c80]">Data</span>
            <Input
              type="date"
              value={formData.dueDate}
              onChange={(event) => updateForm({ dueDate: event.target.value })}
              required
              className="h-10 bg-white"
            />
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#5e6c80]">Categoria</span>
            <select
              className="h-10 w-full rounded-xl border border-[#d9e0ea] bg-white px-3 text-sm text-[#0f1f36] outline-none focus:border-[#3767e8] focus:ring-2 focus:ring-[#3767e8]/15"
              value={formData.category}
              onChange={(event) => updateForm({ category: event.target.value })}
            >
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>

          <AccountPicker
            accounts={accountOptions}
            participants={participants}
            selectedAccountId={formData.accountId || ""}
            loading={accountOptionsLoading}
            onSelect={selectAccount}
          />

          <label className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#5e6c80]">Status</span>
            <select
              className="h-10 w-full rounded-xl border border-[#d9e0ea] bg-white px-3 text-sm text-[#0f1f36] outline-none focus:border-[#3767e8] focus:ring-2 focus:ring-[#3767e8]/15"
              value={formData.status}
              onChange={(event) =>
                updateForm({ status: event.target.value as TransactionStatus })
              }
            >
              <option value="paid">
                {formData.type === "income" ? "Recebido" : "Já pago"}
              </option>
              <option value="pending">
                {formData.type === "income" ? "A receber" : "A pagar"}
              </option>
            </select>
          </label>

          {formData.type === "expense" && (
            <div className="sm:col-span-2">
              <button
                type="button"
                onClick={() => updateForm({ isRecurrent: !formData.isRecurrent })}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#d9e0ea] bg-white p-3 text-left transition hover:border-[#b7c3d4]"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
                      formData.isRecurrent
                        ? "bg-[#3767e8] text-[#ffffff]"
                        : "bg-[#edf1f6] text-[#68758a]"
                    }`}
                  >
                    <Repeat2 size={17} />
                  </span>
                  <span>
                    <span className="block text-sm font-bold text-[#132743]">
                      Repetir mensalmente
                    </span>
                    <span className="block text-xs text-[#718096]">
                      {formData.isRecurrent ? "Ativado" : "Opcional"}
                    </span>
                  </span>
                </span>
                <span className="text-xs font-bold text-[#3767e8]">
                  {formData.isRecurrent ? "Sim" : "Não"}
                </span>
              </button>

              {formData.isRecurrent && (
                <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-[#eef3ff] p-3">
                  <span className="mr-1 text-xs font-semibold text-[#5e6c80]">
                    Quantidade
                  </span>
                  {[3, 6, 12, 24].map((months) => (
                    <button
                      key={months}
                      type="button"
                      aria-pressed={formData.recurrenceMonths === months}
                      onClick={() => updateForm({ recurrenceMonths: months })}
                      className={`h-8 rounded-lg border px-2.5 text-xs font-bold ${
                        formData.recurrenceMonths === months
                          ? "border-[#3767e8] bg-[#3767e8] text-[#ffffff]"
                          : "border-[#cbd6ee] bg-white text-[#526176]"
                      }`}
                    >
                      {months}x
                    </button>
                  ))}
                  <input
                    aria-label="Quantidade personalizada de lançamentos"
                    type="number"
                    min={1}
                    max={60}
                    value={formData.recurrenceMonths}
                    onChange={(event) =>
                      updateForm({ recurrenceMonths: Number(event.target.value) })
                    }
                    className="h-8 w-16 rounded-lg border border-[#cbd6ee] bg-white px-2 text-center text-xs font-bold outline-none focus:border-[#3767e8]"
                  />
                </div>
              )}
            </div>
          )}

          {formData.type === "expense" && (
            <Input
              aria-label="Código de barras"
              placeholder="Código de barras (opcional)"
              value={formData.barCode}
              onChange={(event) => updateForm({ barCode: event.target.value })}
              className="h-10 bg-white font-mono text-sm sm:col-span-2"
            />
          )}
          <Textarea
            aria-label="Observação"
            placeholder="Observação (opcional)"
            value={formData.observation}
            onChange={(event) => updateForm({ observation: event.target.value })}
            className="min-h-16 rounded-xl border-[#d9e0ea] bg-white text-[#0f1f36] focus-visible:border-[#3767e8] focus-visible:ring-[#3767e8]/15 sm:col-span-2"
          />
        </div>
      </details>

      <div className="flex flex-col-reverse gap-2 border-t border-[#e2e7ef] pt-3 sm:flex-row sm:items-center sm:justify-end">
        <span className="mr-auto hidden text-xs text-[#8a95a5] sm:block">
          Os detalhes já estão preenchidos · Ctrl + Enter para salvar
        </span>
        {isEditing && (
          <Button
            type="button"
            variant="outline"
            className="h-11 px-5"
            onClick={onCancelEdit}
          >
            Cancelar
          </Button>
        )}
        <Button type="submit" className="h-11 px-5 text-sm sm:min-w-44">
          {isEditing ? (
            <>
              <Save size={18} className="mr-2" /> Salvar alterações
            </>
          ) : (
            <>
              <Plus size={18} className="mr-2" /> Salvar
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

function GoalExpenseAwareness({
  guidance,
  expenseCents,
  hideValues,
  recurrenceCount,
}: {
  guidance: GoalFundingGuidance;
  expenseCents: number;
  hideValues: boolean;
  recurrenceCount: number;
}) {
  const impact = calculateGoalExpenseImpact(guidance, expenseCents);
  const displayMoney = (cents: number) =>
    hideValues ? "••••••" : formatCurrency(cents / 100);
  const critical = impact.status === "critical";

  let message = (
    <>
      Suas metas pedem cerca de <strong>{displayMoney(guidance.monthlyNeedCents)}/mês</strong>. Informe o valor para ver o impacto deste gasto.
    </>
  );
  if (expenseCents > 0 && critical) {
    message = (
      <>
        Este gasto deixaria a projeção do ciclo em <strong>{displayMoney(impact.projectedBalanceAfterCents)}</strong>. Confira os compromissos antes de salvar.
      </>
    );
  } else if (expenseCents > 0 && guidance.suggestedContributionCents <= 0) {
    message = (
      <>
        O ciclo já não possui uma margem conservadora para as metas. Depois deste gasto, a projeção fica em <strong>{displayMoney(impact.projectedBalanceAfterCents)}</strong>.
      </>
    );
  } else if (expenseCents > 0 && impact.contributionReductionCents > 0) {
    message = (
      <>
        Este gasto reduz em <strong>{displayMoney(impact.contributionReductionCents)}</strong> a margem sugerida para as metas. Restariam <strong>{displayMoney(impact.suggestedContributionAfterCents)}</strong> neste ciclo.
      </>
    );
  } else if (expenseCents > 0) {
    message = (
      <>
        Após este gasto, a projeção do ciclo fica em <strong>{displayMoney(impact.projectedBalanceAfterCents)}</strong>. O ritmo das metas continua visível para comparação.
      </>
    );
  }

  return (
    <aside className={`rounded-xl border p-3 ${critical ? "border-[#efc9c4] bg-[#fff7f5]" : "border-[#d4def4] bg-[#f7f9ff]"}`}>
      <div className="flex items-start gap-2.5">
        <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${critical ? "bg-[#ffe9e5] text-[#b95045]" : "bg-[#e9efff] text-[#315fcf]"}`}>
          {critical ? <AlertTriangle size={16} /> : <Target size={16} />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-extrabold uppercase tracking-wide text-[#536176]">
              Impacto nas metas
            </p>
            <Link href="/dashboard/goals" className="text-xs font-extrabold text-[#315fcf] hover:underline">
              Ver metas
            </Link>
          </div>
          <p className="mt-1.5 text-xs leading-5 text-[#65738a]">{message}</p>
          {recurrenceCount > 1 && expenseCents > 0 && (
            <p className="mt-1 text-[11px] leading-4 text-[#8792a4]">
              Recorrência de {recurrenceCount} lançamentos: o cálculo acima considera uma parcela no ciclo atual.
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}

function ExpenseAllocationPanel({
  accountOptions,
  participants,
  formData,
  updateForm,
}: {
  accountOptions: FinancialAccountOption[];
  participants: WorkspaceParticipant[];
  formData: TransactionFormData;
  updateForm: (patch: Partial<TransactionFormData>) => void;
}) {
  const currentParticipant =
    participants.find((participant) => participant.isCurrentUser) ||
    participants[0];
  const selectedAccount = accountOptions.find(
    (account) => account.id === formData.accountId,
  );
  const isShared = formData.scope === "shared";
  const beneficiaryId = formData.beneficiaryUserIds?.[0];
  const amountCents = moneyToCents(Number(formData.amount));
  const customShares = formData.shares || [];
  const customTotalCents = customShares.reduce(
    (total, share) => total + moneyToCents(Number(share.amount)),
    0,
  );
  const customDifferenceCents = amountCents - customTotalCents;

  const participantName = (userId?: string) => {
    const participant = participants.find((item) => item.userId === userId);
    if (!participant) return "Participante";
    return (
      participant.displayName.split(" ")[0] ||
      (participant.isCurrentUser ? "Você" : "Seu par")
    );
  };

  const payerId =
    selectedAccount?.ownership === "joint"
      ? undefined
      : selectedAccount?.ownerUserId ||
        formData.paidByUserId ||
        currentParticipant?.userId;
  const payerLabel =
    selectedAccount?.ownership === "joint"
      ? "Saldo conjunto"
      : participantName(payerId);
  const beneficiaryLabel = participantName(beneficiaryId);
  const allocationLabel =
    selectedAccount?.ownership === "joint"
      ? "Saldo conjunto · sem acerto"
      : isShared
        ? `Nosso · ${formData.splitMethod === "custom" ? "divisão personalizada" : "divisão igual"}`
        : beneficiaryId === payerId
          ? `${beneficiaryLabel} · fora do acerto`
          : `${beneficiaryLabel} · entra no acerto`;

  const selectSplitMethod = (method: "equal" | "custom") => {
    if (method === "equal") {
      updateForm({ splitMethod: method, shares: [] });
      return;
    }
    const shares = splitCentsEqually(
      amountCents,
      participants.map((participant) => participant.userId),
    ).map((share) => ({
      userId: share.userId,
      amount: (share.amountCents / 100).toFixed(2),
    }));
    updateForm({ splitMethod: method, shares });
  };

  return (
    <details className="group rounded-xl border border-[#dce4f0] bg-[#f8fafd]">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-3.5 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3767e8]/20 [&::-webkit-details-marker]:hidden">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#eaf0ff] text-[#3767e8]">
          <Scale size={17} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-sm font-bold text-[#132743]">
            Acerto do ciclo
            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#718096]">
              Opcional
            </span>
          </span>
          <span className="mt-0.5 block truncate text-xs text-[#718096]">
            {allocationLabel}
          </span>
        </span>
        <ChevronDown
          size={18}
          className="shrink-0 text-[#718096] transition-transform group-open:rotate-180"
        />
      </summary>

      <div className="border-t border-[#e2e7ef] bg-white p-3.5">
        <p className="text-xs leading-5 text-[#65738a]">
          O acerto só é sugerido quando alguém paga a parte do outro. Nada é cobrado ou movimentado automaticamente.
        </p>

        {isShared && (
          <div className="mt-3 rounded-xl bg-[#f7f9fc] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#132743]">Divisão</span>
              <div className="flex rounded-lg bg-[#e9edf4] p-0.5">
                <button
                  type="button"
                  onClick={() => selectSplitMethod("equal")}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-bold ${
                    formData.splitMethod !== "custom"
                      ? "bg-white text-[#132743] shadow-sm"
                      : "text-[#718096]"
                  }`}
                >
                  Igual
                </button>
                <button
                  type="button"
                  onClick={() => selectSplitMethod("custom")}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-bold ${
                    formData.splitMethod === "custom"
                      ? "bg-white text-[#132743] shadow-sm"
                      : "text-[#718096]"
                  }`}
                >
                  Personalizar
                </button>
              </div>
            </div>

            {formData.splitMethod === "custom" ? (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {participants.map((participant) => {
                  const share = customShares.find(
                    (item) => item.userId === participant.userId,
                  );
                  return (
                    <label key={participant.userId} className="space-y-1">
                      <span className="text-xs font-semibold text-[#5e6c80]">
                        {participantName(participant.userId)}
                      </span>
                      <CurrencyInput
                        value={share?.amount || ""}
                        onValueChange={(amount) =>
                          updateForm({
                            shares: participants.map((item) => ({
                              userId: item.userId,
                              amount:
                                item.userId === participant.userId
                                  ? amount
                                  : customShares.find(
                                      (current) => current.userId === item.userId,
                                    )?.amount || "",
                            })),
                          })
                        }
                        className="h-10 bg-white font-mono font-bold"
                      />
                    </label>
                  );
                })}
                <p
                  className={`text-xs font-bold sm:col-span-2 ${
                    customDifferenceCents === 0
                      ? "text-[#178266]"
                      : "text-[#bd4f43]"
                  }`}
                >
                  {customDifferenceCents === 0
                    ? "Divisão fechada."
                    : customDifferenceCents > 0
                      ? `Faltam ${formatCurrency(customDifferenceCents / 100)}.`
                      : `Excedeu ${formatCurrency(Math.abs(customDifferenceCents) / 100)}.`}
                </p>
              </div>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {splitCentsEqually(
                  amountCents,
                  participants.map((participant) => participant.userId),
                ).map((share) => (
                  <span
                    key={share.userId}
                    className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-[#5e6c80]"
                  >
                    {participantName(share.userId)} · {formatCurrency(share.amountCents / 100)}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mt-3 flex flex-col gap-2 border-t border-[#edf0f5] pt-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-[#65738a]">
            Pago por <strong className="text-[#132743]">{payerLabel}</strong>
          </span>
          {!selectedAccount && (
            <select
              aria-label="Quem pagou"
              value={formData.paidByUserId || currentParticipant?.userId || ""}
              onChange={(event) =>
                updateForm({
                  fundingSource: "participant",
                  paidByUserId: event.target.value,
                })
              }
              className="h-9 rounded-lg border border-[#d9e0ea] bg-white px-2.5 text-xs font-bold text-[#132743] outline-none focus:border-[#3767e8]"
            >
              {participants.map((participant) => (
                <option key={participant.userId} value={participant.userId}>
                  {participant.isCurrentUser
                    ? "Eu paguei"
                    : `${participantName(participant.userId)} pagou`}
                </option>
              ))}
            </select>
          )}
          {selectedAccount?.ownership === "joint" && (
            <span className="text-xs font-semibold text-[#178266]">
              Saldo conjunto não gera acerto.
            </span>
          )}
        </div>
      </div>
    </details>
  );
}

function AccountPicker({
  accounts,
  participants,
  selectedAccountId,
  loading,
  onSelect,
}: {
  accounts: FinancialAccountOption[];
  participants: WorkspaceParticipant[];
  selectedAccountId: string;
  loading: boolean;
  onSelect: (accountId: string) => void;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{
    left: number;
    width: number;
    top?: number;
    bottom?: number;
    maxHeight: number;
  }>();
  const selectedAccount = accounts.find(
    (account) => account.id === selectedAccountId,
  );

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const viewportPadding = 12;
    const gap = 6;
    const spaceBelow = window.innerHeight - rect.bottom - viewportPadding;
    const spaceAbove = rect.top - viewportPadding;
    const openAbove = spaceBelow < 240 && spaceAbove > spaceBelow;
    const availableHeight = (openAbove ? spaceAbove : spaceBelow) - gap;
    const width = Math.min(
      Math.max(rect.width, 280),
      window.innerWidth - viewportPadding * 2,
    );
    const left = Math.min(
      Math.max(viewportPadding, rect.left),
      window.innerWidth - width - viewportPadding,
    );

    setMenuPosition({
      left,
      width,
      maxHeight: Math.max(96, Math.min(320, availableHeight)),
      ...(openAbove
        ? { bottom: window.innerHeight - rect.top + gap }
        : { top: rect.bottom + gap }),
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updateMenuPosition();
  }, [open, updateMenuPosition]);

  useEffect(() => {
    if (!open) return;

    const closeOnOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("resize", updateMenuPosition);
    window.addEventListener("scroll", updateMenuPosition, true);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("resize", updateMenuPosition);
      window.removeEventListener("scroll", updateMenuPosition, true);
    };
  }, [open, updateMenuPosition]);

  const select = (accountId: string) => {
    onSelect(accountId);
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div className="space-y-1.5">
      <label
        id="transaction-account-picker-label"
        className="block text-xs font-semibold text-[#5e6c80]"
      >
        Conta
      </label>
      <button
        ref={triggerRef}
        type="button"
        aria-labelledby="transaction-account-picker-label"
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={loading}
        onClick={() => setOpen((current) => !current)}
        className="flex min-h-12 w-full items-center gap-2 rounded-xl border border-[#d9e0ea] bg-white px-3 text-left text-sm text-[#0f1f36] outline-none transition hover:border-[#b8c6d8] focus-visible:border-[#3767e8] focus-visible:ring-2 focus-visible:ring-[#3767e8]/15 disabled:cursor-wait"
      >
        {loading ? (
          <span className="truncate text-[#718096]">Carregando contas…</span>
        ) : selectedAccount ? (
          <>
            <BankBrandIcon
              institutionName={selectedAccount.institutionName}
              type={selectedAccount.type}
              className="h-8 w-8 rounded-lg"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold text-[#132743]">
                {getFinancialAccountInstitutionLabel(selectedAccount)}
              </span>
              <span className="block truncate text-[11px] text-[#718096]">
                {getFinancialAccountOwnerLabel(selectedAccount, participants)}
              </span>
            </span>
          </>
        ) : (
          <>
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#f1f4f8] text-[#718096]">
              <Landmark size={14} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">Sem conta</span>
              <span className="block truncate text-[11px] text-[#718096]">
                Não altera saldo bancário
              </span>
            </span>
          </>
        )}
        <ChevronDown
          size={16}
          className={`ml-auto shrink-0 text-[#718096] transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && !loading && menuPosition && typeof document !== "undefined"
        ? createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-labelledby="transaction-account-picker-label"
            style={menuPosition}
            className="fixed z-[120] space-y-1 overflow-y-auto overscroll-contain rounded-xl border border-[#d9e0ea] bg-white p-1.5 shadow-[0_22px_60px_-20px_rgba(15,31,54,.48)]"
          >
            <button
              type="button"
              role="option"
              aria-selected={!selectedAccountId}
              onClick={() => select("")}
              className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition hover:bg-[#f4f7fb]"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#f1f4f8] text-[#718096]">
                <Landmark size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-[#132743]">Sem conta</span>
                <span className="block text-[11px] text-[#718096]">Não altera saldo bancário</span>
              </span>
              {!selectedAccountId && <Check size={16} className="text-[#3767e8]" />}
            </button>

            {accounts.map((account) => (
              <button
                key={account.id}
                type="button"
                role="option"
                aria-selected={selectedAccountId === account.id}
                onClick={() => select(account.id)}
                className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition hover:bg-[#eef3ff]"
              >
                <BankBrandIcon
                  institutionName={account.institutionName}
                  type={account.type}
                  className="h-9 w-9"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-[#132743]">
                    {getFinancialAccountInstitutionLabel(account)}
                  </span>
                  <span className="block truncate text-[11px] text-[#718096]">
                    {getFinancialAccountOwnerLabel(account, participants)}
                  </span>
                </span>
                {selectedAccountId === account.id && (
                  <Check size={16} className="shrink-0 text-[#3767e8]" />
                )}
              </button>
            ))}
          </div>,
          document.body,
        )
        : null}
    </div>
  );
}
