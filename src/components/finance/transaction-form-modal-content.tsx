import { Dispatch, FormEvent, SetStateAction } from "react";
import {
  ChevronDown,
  CircleDollarSign,
  Plus,
  ReceiptText,
  Repeat2,
  Save,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BankBrandIcon } from "@/components/accounts/bank-brand-icon";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { WorkspaceParticipant } from "@/contexts/workspace-context";
import { addMonthsToDateKey, getLocalDateKey } from "@/lib/finance/date";
import type { FinancialAccountOption } from "@/lib/finance/account-types";
import { TransactionFormData, TransactionStatus } from "@/lib/types";
import { formatDate } from "@/lib/utils";

interface TransactionFormModalContentProps {
  categories: string[];
  accountOptions: FinancialAccountOption[];
  participants: WorkspaceParticipant[];
  formData: TransactionFormData;
  isEditing: boolean;
  onFormDataChange: Dispatch<SetStateAction<TransactionFormData>>;
  onCancelEdit: () => void;
  onSubmit: (event: FormEvent) => void;
}

export function TransactionFormModalContent({
  categories,
  accountOptions,
  participants,
  formData,
  isEditing,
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
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#e2e7ef] bg-[#f1f4f9] p-1.5" aria-label="Tipo da movimentação">
        <button
          type="button"
          onClick={() =>
            updateForm({
              type: "income",
              isRecurrent: false,
              recurrenceMonths: 12,
            })
          }
          className={`inline-flex h-11 items-center justify-center gap-2 rounded-md text-sm font-bold transition-all ${
            formData.type === "income"
              ? "bg-white text-[#187653] shadow-sm ring-1 ring-[#c9dfd8]"
              : "text-[#718096] hover:bg-white/60 hover:text-[#31443b]"
          }`}
        >
          <CircleDollarSign size={17} />
          Entrada
        </button>
        <button
          type="button"
          onClick={() => updateForm({ type: "expense" })}
          className={`inline-flex h-11 items-center justify-center gap-2 rounded-md text-sm font-bold transition-all ${
            formData.type === "expense"
              ? "bg-white text-[#bd4f43] shadow-sm ring-1 ring-[#f0d2cc]"
              : "text-[#718096] hover:bg-white/60 hover:text-[#31443b]"
          }`}
        >
          <ReceiptText size={17} />
          Saída
        </button>
      </div>

      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-[1.2fr_0.8fr]">
          <label className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#5e6c80]">
              Descrição
            </span>
            <Input
              autoFocus
              placeholder="Ex.: Mercado do bairro"
              value={formData.description}
              onChange={(event) =>
                updateForm({ description: event.target.value })
              }
              required
              className="h-11 bg-white text-base"
            />
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#5e6c80]">
              Valor
            </span>
            <CurrencyInput
              placeholder="0,00"
              value={formData.amount}
              onValueChange={(amount) => updateForm({ amount })}
              required
              className="h-11 bg-white font-mono text-lg font-bold text-[#0f1f36]"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-2" aria-label="Categorias rápidas">
          {categories.slice(1, 7).map((category) => (
            <button
              key={category}
              type="button"
              aria-pressed={formData.category === category}
              onClick={() => updateForm({ category })}
              className={`h-8 rounded-xl border px-3 text-xs font-bold transition ${
                formData.category === category
                  ? "border-[#2f66e8] bg-[#eaf0ff] text-[#2456cb]"
                  : "border-[#dfe5ee] bg-white text-[#65738a] hover:border-[#b8c6d8]"
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#5e6c80]">
              Data
            </span>
            <Input
              type="date"
              value={formData.dueDate}
              onChange={(event) => {
                const dueDate = event.target.value;
                updateForm({
                  dueDate,
                });
              }}
              required
              className="h-11 bg-white"
            />
            <div className="flex gap-1.5 pt-1">
              {[0, 1].map((offset) => {
                const date = new Date();
                date.setDate(date.getDate() + offset);
                const value = getLocalDateKey(date);
                return (
                  <button
                    key={offset}
                    type="button"
                    onClick={() => updateForm({ dueDate: value })}
                    className="rounded-lg bg-[#f1f4f8] px-2.5 py-1 text-xs font-semibold text-[#65738a] hover:bg-[#eaf0ff] hover:text-[#2456cb]"
                  >
                    {offset === 0 ? "Hoje" : "Amanhã"}
                  </button>
                );
              })}
            </div>
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#5e6c80]">
              Categoria
            </span>
            <select
              className="h-11 w-full rounded-xl border border-[#d9e0ea] bg-white px-3 text-sm text-[#0f1f36] outline-none focus:border-[#3767e8] focus:ring-2 focus:ring-[#3767e8]/15"
              value={formData.category}
              onChange={(event) => updateForm({ category: event.target.value })}
            >
              {categories.slice(1).map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </label>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#5e6c80]">
              Conta
            </span>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Conta da movimentação">
              <button
                type="button"
                role="radio"
                aria-checked={!formData.accountId}
                onClick={() => selectAccount("")}
                className={`flex h-11 items-center rounded-xl border px-3 text-xs font-bold transition ${
                  !formData.accountId
                    ? "border-[#2f66e8] bg-[#eaf0ff] text-[#2456cb]"
                    : "border-[#d9e0ea] bg-white text-[#65738a]"
                }`}
              >
                Sem conta
              </button>
              {accountOptions.map((account) => (
                <button
                  key={account.id}
                  type="button"
                  role="radio"
                  aria-checked={formData.accountId === account.id}
                  onClick={() => selectAccount(account.id)}
                  className={`flex h-11 min-w-0 items-center gap-2 rounded-xl border pr-3 text-left transition ${
                    formData.accountId === account.id
                      ? "border-[#2f66e8] bg-[#f5f8ff]"
                      : "border-[#d9e0ea] bg-white hover:border-[#b8c6d8]"
                  }`}
                >
                  <BankBrandIcon
                    institutionName={account.institutionName}
                    type={account.type}
                    className="h-9 w-9 rounded-lg"
                  />
                  <span className="max-w-28 truncate text-xs font-bold text-[#102540]">
                    {account.name}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <label className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#5e6c80]">
              Status
            </span>
            <select
              className="h-11 w-full rounded-xl border border-[#d9e0ea] bg-white px-3 text-sm text-[#0f1f36] outline-none focus:border-[#3767e8] focus:ring-2 focus:ring-[#3767e8]/15"
              value={formData.status}
              onChange={(event) => {
                const status = event.target.value as TransactionStatus;
                updateForm({ status });
              }}
            >
              <option value="paid">
                {formData.type === "income" ? "Recebido" : "Já pago"}
              </option>
              <option value="pending">
                {formData.type === "income" ? "A receber" : "A pagar"}
              </option>
            </select>
          </label>
        </div>
      </div>

      {formData.type === "expense" && (
        <div className="border-t border-[#e2e7ef] pt-3">
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-1 py-2 text-sm font-bold text-[#3767e8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3767e8]/20">
              Mais opções
              <span className="flex items-center gap-2 text-sm font-normal text-[#718096]">
                {formData.isRecurrent ? "Recorrente" : "Boleto e observação"}
                <ChevronDown
                  size={18}
                  className="text-[#3767e8] transition-transform group-open:rotate-180"
                />
              </span>
            </summary>

            <div className="mt-3 space-y-4 rounded-xl bg-[#f7f9fc] p-4">
              <button
                type="button"
                onClick={() => updateForm({ isRecurrent: !formData.isRecurrent })}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border bg-white p-3 text-left transition ${
                  formData.isRecurrent
                    ? "border-[#b9c9f8]"
                    : "border-[#d9e0ea] hover:border-[#b7c3d4]"
                }`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      formData.isRecurrent
                        ? "bg-[#3767e8] text-white"
                        : "bg-[#edf1f6] text-[#68758a]"
                    }`}
                  >
                    <Repeat2 size={17} />
                  </span>
                  <span>
                    <span className="block text-sm font-bold text-[#132743]">
                      Repetir mensalmente
                    </span>
                    <span className="block text-sm text-[#718096]">
                      Cria os próximos lançamentos.
                    </span>
                  </span>
                </span>
                <span
                  className={`rounded-full px-2.5 py-1 text-sm font-bold ${
                    formData.isRecurrent
                      ? "bg-[#eef3ff] text-[#2854cf]"
                      : "bg-[#edf1f6] text-[#718096]"
                  }`}
                >
                  {formData.isRecurrent ? "Sim" : "Não"}
                </span>
              </button>

              {formData.isRecurrent && (
                <div className="rounded-xl border border-[#d7e2ff] bg-[#eef3ff] p-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-[180px_1fr] sm:items-end">
                    <label>
                      <span className="text-sm font-semibold text-[#5e6c80]">
                        Número de lançamentos
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={formData.recurrenceMonths}
                        onChange={(event) =>
                          updateForm({ recurrenceMonths: Number(event.target.value) })
                        }
                        className="mt-1.5 h-11 w-full rounded-xl border border-[#b9c9f8] bg-white px-3 text-sm text-[#132743] outline-none focus:ring-2 focus:ring-[#3767e8]/15"
                      />
                    </label>
                    <p className="pb-2 text-sm text-[#5e6c80]">
                      {formData.recurrenceMonths} lançamentos a partir de{" "}
                      {formatDate(formData.dueDate)}.
                    </p>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2" aria-label="Durações rápidas">
                    {[3, 6, 12, 24].map((months) => (
                      <button
                        key={months}
                        type="button"
                        aria-pressed={formData.recurrenceMonths === months}
                        onClick={() => updateForm({ recurrenceMonths: months })}
                        className={`h-9 rounded-lg border px-3 text-sm font-semibold transition ${
                          formData.recurrenceMonths === months
                            ? "border-[#3767e8] bg-[#3767e8] text-white"
                            : "border-[#cbd6ee] bg-white text-[#526176] hover:border-[#9fb3e8]"
                        }`}
                      >
                        {months} meses
                      </button>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {Array.from({
                      length: Math.min(4, formData.recurrenceMonths),
                    }).map((_, index) => (
                      <span
                        key={index}
                        className="rounded-md bg-white px-2.5 py-1 text-sm font-semibold text-[#2854cf]"
                      >
                        {formatDate(addMonthsToDateKey(formData.dueDate, index))}
                      </span>
                    ))}
                    {formData.recurrenceMonths > 4 && (
                      <span className="rounded-md bg-white px-2.5 py-1 text-sm font-semibold text-[#2854cf]">
                        +{formData.recurrenceMonths - 4}
                      </span>
                    )}
                  </div>
                </div>
              )}

              <Input
                placeholder="Código de barras"
                value={formData.barCode}
                onChange={(event) => updateForm({ barCode: event.target.value })}
                className="h-11 bg-white font-mono text-sm"
              />
              <Textarea
                placeholder="Observação (opcional)"
                value={formData.observation}
                onChange={(event) => updateForm({ observation: event.target.value })}
                className="min-h-20 rounded-xl border-[#d9e0ea] bg-white text-[#0f1f36] focus-visible:border-[#3767e8] focus-visible:ring-[#3767e8]/15"
              />
            </div>
          </details>
        </div>
      )}

      <div className="flex flex-col-reverse gap-2 border-t border-[#e2e7ef] bg-white pt-3 sm:flex-row sm:justify-end">
        <span className="mr-auto hidden self-center text-xs text-[#8a95a5] sm:block">
          Ctrl + Enter para salvar
        </span>
        {isEditing && (
          <Button
            type="button"
            variant="outline"
            className="h-11 px-5 sm:min-w-32"
            onClick={onCancelEdit}
          >
            Cancelar
          </Button>
        )}
        <Button
          type="submit"
          className="h-11 px-5 text-sm sm:min-w-48"
        >
          {isEditing ? (
            <>
              <Save size={18} className="mr-2" /> Salvar alterações
            </>
          ) : (
            <>
              <Plus size={18} className="mr-2" /> Salvar movimentação
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
