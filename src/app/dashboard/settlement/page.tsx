"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  HeartHandshake,
  Info,
  ReceiptText,
  Scale,
  ShieldCheck,
  UsersRound,
  WalletCards,
} from "lucide-react";
import { getFinancialAccountOptions } from "@/actions/account-actions";
import { usePreferences } from "@/contexts/preferences-context";
import {
  useWorkspace,
  type WorkspaceParticipant,
} from "@/contexts/workspace-context";
import { useFinance } from "@/hooks/use-finance";
import {
  calculateCycleSettlement,
  type SettlementTransfer,
} from "@/lib/finance/expense-splits";
import type { FinancialAccountOption } from "@/lib/finance/account-types";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function SettlementPage() {
  const {
    snapshotTransactions,
    cycleRange,
    ensureRangeLoaded,
    loading,
    user,
  } = useFinance();
  const { activeWorkspace } = useWorkspace();
  const { hideValues, toggleHideValues } = usePreferences();
  const [accounts, setAccounts] = useState<FinancialAccountOption[]>([]);

  const participants = useMemo<WorkspaceParticipant[]>(() => {
    if (activeWorkspace?.participants.length) return activeWorkspace.participants;
    if (!user) return [];
    return [
      {
        userId: user.uid,
        displayName: user.displayName || user.email?.split("@")[0] || "Você",
        email: user.email || "",
        isCurrentUser: true,
      },
    ];
  }, [activeWorkspace?.participants, user]);

  useEffect(() => {
    void ensureRangeLoaded(cycleRange);
  }, [cycleRange, ensureRangeLoaded]);

  useEffect(() => {
    let active = true;
    void getFinancialAccountOptions(true).then((options) => {
      if (active) setAccounts(options);
    });
    return () => {
      active = false;
    };
  }, [activeWorkspace?.id]);

  const cycleTransactions = useMemo(
    () =>
      snapshotTransactions.filter(
        (transaction) =>
          transaction.dueDate >= cycleRange.from &&
          transaction.dueDate <= cycleRange.to,
      ),
    [cycleRange.from, cycleRange.to, snapshotTransactions],
  );
  const settlement = useMemo(
    () =>
      calculateCycleSettlement(
        cycleTransactions,
        participants.map((participant) => participant.userId),
        accounts,
      ),
    [accounts, cycleTransactions, participants],
  );

  const displayCents = (amountCents: number) =>
    hideValues ? "••••••" : formatCurrency(amountCents / 100);
  const participantById = new Map(
    participants.map((participant) => [participant.userId, participant]),
  );
  const participantName = (userId: string) => {
    const participant = participantById.get(userId);
    if (!participant) return "Participante anterior";
    return participant.isCurrentUser
      ? `${participant.displayName.split(" ")[0]} (você)`
      : participant.displayName.split(" ")[0] || "Seu par";
  };
  const hasAllocationData =
    settlement.eligibleTransactionCount > 0 ||
    settlement.jointFundedTransactionCount > 0;

  return (
    <div className="animate-in fade-in pb-10 duration-500">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="app-kicker">Meu, seu e nosso</p>
          <h1 className="app-title mt-1">Acerto do ciclo</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#65738a]">
            Uma conferência transparente do que cada pessoa adiantou. O cálculo sugere o menor ajuste possível, sem cobrar ou movimentar dinheiro automaticamente.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="rounded-2xl border border-[#e2e7ef] bg-[#ffffff] px-4 py-2.5 text-right">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#718096]">Ciclo analisado</p>
            <p className="mt-0.5 text-xs font-extrabold text-[#132743]">
              {formatDate(cycleRange.from)} — {formatDate(cycleRange.to)}
            </p>
          </div>
          <button
            type="button"
            aria-label={hideValues ? "Mostrar valores" : "Ocultar valores"}
            onClick={toggleHideValues}
            className="grid h-12 w-12 place-items-center rounded-2xl border border-[#e2e7ef] bg-[#ffffff] text-[#65738a] transition hover:bg-white"
          >
            {hideValues ? <Eye size={18} /> : <EyeOff size={18} />}
          </button>
        </div>
      </header>

      <section className="mt-6 grid gap-3 md:grid-cols-3">
        <SummaryCard
          icon={<HeartHandshake size={18} />}
          label="Despesas nossas"
          value={displayCents(settlement.totalSharedCents)}
          detail={`${settlement.sharedTransactionCount} compartilhada${settlement.sharedTransactionCount === 1 ? "" : "s"} paga${settlement.sharedTransactionCount === 1 ? "" : "s"}`}
          tone="coral"
        />
        <SummaryCard
          icon={<WalletCards size={18} />}
          label="Pago pelo saldo conjunto"
          value={displayCents(settlement.jointFundedCents)}
          detail="Já é dos dois e não entra no acerto"
          tone="lime"
        />
        <SummaryCard
          icon={<Scale size={18} />}
          label="Ajuste sugerido"
          value={displayCents(settlement.amountToSettleCents)}
          detail={
            settlement.transfers.length
              ? `${settlement.transfers.length} transferência${settlement.transfers.length === 1 ? "" : "s"} para equilibrar`
              : "Nenhuma transferência necessária"
          }
          tone="violet"
        />
      </section>

      <section className="mt-4 flex items-start gap-3 rounded-2xl border border-[#dce4f0] bg-[#eef3ff] p-4 text-sm text-[#2854cf]">
        <ShieldCheck size={19} className="mt-0.5 shrink-0" />
        <p className="leading-6">
          O acerto usa somente despesas pagas com divisão explícita. Despesas pessoais pagas pela própria pessoa continuam privadas do cálculo; apenas o valor necessário para equilibrar aparece aqui.
        </p>
      </section>

      {loading && !hasAllocationData ? (
        <div className="mt-5 h-64 animate-pulse rounded-[24px] border border-[#e2e7ef] bg-[#ffffff]" />
      ) : !hasAllocationData ? (
        <EmptySettlement participantCount={participants.length} />
      ) : (
        <>
          <div className="mt-5 grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
            <section className="rounded-[24px] border border-[#e2e7ef] bg-[#ffffff] p-5 shadow-[0_20px_55px_-46px_rgba(15,31,54,.38)]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold text-[#132743]">Como ficou para cada pessoa</h2>
                  <p className="mt-1 text-xs leading-5 text-[#718096]">Pago é o desembolso pessoal. Parte é o que ficou sob responsabilidade da pessoa.</p>
                </div>
                <span className="rounded-full bg-[#eef3ff] px-3 py-1.5 text-xs font-extrabold text-[#2f66e8]">
                  {settlement.eligibleTransactionCount} no acerto
                </span>
              </div>

              <div className="mt-5 space-y-3">
                {settlement.participants.map((participant) => (
                  <article key={participant.userId} className="rounded-2xl border border-[#e7ebf1] bg-[#f7f9fc] p-4">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#eaf0ff] text-xs font-black text-[#3767e8]">
                          {initials(participantName(participant.userId))}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-extrabold text-[#132743]">{participantName(participant.userId)}</p>
                          <p className="mt-1 text-xs text-[#718096]">
                            Pagou {displayCents(participant.paidCents)} · Parte {displayCents(participant.owedCents)}
                          </p>
                          {participant.coveredByJointCents > 0 && (
                            <p className="mt-1 text-xs text-[#178266]">{displayCents(participant.coveredByJointCents)} cobertos pelo saldo conjunto</p>
                          )}
                        </div>
                      </div>
                      <BalanceLabel balanceCents={participant.balanceCents} displayCents={displayCents} />
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section className="rounded-[24px] border border-[#dce4f0] bg-[#eef3ff] p-5">
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#3767e8] text-white"><Scale size={20} /></span>
                <div>
                  <h2 className="text-base font-extrabold text-[#132743]">Como equilibrar</h2>
                  <p className="mt-1 text-xs leading-5 text-[#65738a]">Uma sugestão líquida, sem transformar reembolso em receita ou despesa.</p>
                </div>
              </div>

              {settlement.transfers.length ? (
                <div className="mt-5 space-y-3">
                  {settlement.transfers.map((transfer) => (
                    <TransferSuggestion
                      key={`${transfer.from.id}:${transfer.to.id}`}
                      transfer={transfer}
                      participantName={participantName}
                      displayCents={displayCents}
                    />
                  ))}
                  <p className="pt-2 text-xs leading-5 text-[#65738a]">
                    Quando vocês fizerem o pagamento fora do app, registrem uma transferência entre as contas pessoais para manter os saldos coerentes.
                  </p>
                </div>
              ) : (
                <div className="mt-5 rounded-2xl border border-[#cfe8df] bg-[#eaf8f3] p-4">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-[#178266]"><CheckCircle2 size={18} /> Tudo equilibrado</div>
                  <p className="mt-1 text-xs leading-5 text-[#5d716b]">O que cada pessoa pagou já corresponde às partes assumidas.</p>
                </div>
              )}
            </section>
          </div>

          {settlement.settlementExpenses.length > 0 && (
            <section className="mt-5 rounded-[24px] border border-[#e2e7ef] bg-[#ffffff] p-5">
              <div>
                <h2 className="text-base font-extrabold text-[#132743]">O que formou este acerto</h2>
                <p className="mt-1 text-xs text-[#718096]">Somente itens que geraram uma diferença entre quem pagou e de quem era a parte.</p>
              </div>
              <div className="mt-4 divide-y divide-[#e7ebf1]">
                {settlement.settlementExpenses.map((expense) => (
                  <div key={expense.transactionId} className="grid gap-2 py-3 sm:grid-cols-[1fr_auto] sm:items-center">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#132743]">{expense.description}</p>
                      <p className="mt-0.5 text-xs text-[#718096]">{formatDate(expense.dueDate)} · pago por {participantName(expense.paidByUserId)}</p>
                    </div>
                    <p className="text-sm font-extrabold text-[#3767e8]">{displayCents(expense.debts.reduce((total, debt) => total + debt.amountCents, 0))}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {settlement.ignoredTransactionCount > 0 && (
        <p className="mt-4 flex items-start gap-2 rounded-2xl border border-[#ead9c4] bg-[#fff7e7] px-4 py-3 text-xs leading-5 text-[#856945]">
          <Info size={15} className="mt-0.5 shrink-0" />
          {settlement.ignoredTransactionCount} registro{settlement.ignoredTransactionCount === 1 ? " foi ignorado" : "s foram ignorados"} porque a divisão antiga está incompleta ou a conta vinculada não está disponível. Edite a movimentação para corrigir.
        </p>
      )}
    </div>
  );
}

function SummaryCard({ icon, label, value, detail, tone }: { icon: React.ReactNode; label: string; value: string; detail: string; tone: "coral" | "lime" | "violet" }) {
  const tones = { coral: "bg-[#fff0ed] text-[#bd4f43]", lime: "bg-[#eaf8f3] text-[#178266]", violet: "bg-[#eaf0ff] text-[#3767e8]" };
  return (
    <article className="rounded-[22px] border border-[#e2e7ef] bg-[#ffffff] p-5 shadow-[0_18px_45px_-40px_rgba(15,31,54,.38)]">
      <div className="flex items-center gap-3"><span className={`grid h-10 w-10 place-items-center rounded-xl ${tones[tone]}`}>{icon}</span><p className="text-xs font-extrabold uppercase tracking-[.09em] text-[#718096]">{label}</p></div>
      <p className="mt-4 text-2xl font-black tracking-tight text-[#132743]">{value}</p><p className="mt-1 text-xs text-[#718096]">{detail}</p>
    </article>
  );
}

function TransferSuggestion({ transfer, participantName, displayCents }: { transfer: SettlementTransfer; participantName: (id: string) => string; displayCents: (cents: number) => string }) {
  return (
    <article className="rounded-2xl border border-[#cfd9f3] bg-white p-4">
      <p className="text-xs font-semibold text-[#65738a]">{participantName(transfer.from.id)} transfere para {participantName(transfer.to.id)}</p>
      <p className="mt-2 text-right text-xl font-black text-[#132743]">{displayCents(transfer.amountCents)}</p>
    </article>
  );
}

function BalanceLabel({ balanceCents, displayCents }: { balanceCents: number; displayCents: (cents: number) => string }) {
  if (balanceCents === 0) return <span className="rounded-full bg-[#eaf8f3] px-3 py-1.5 text-xs font-extrabold text-[#178266]">Equilibrado</span>;
  const shouldReceive = balanceCents > 0;
  return (
    <div className="sm:text-right"><p className="text-[10px] font-bold uppercase tracking-wider text-[#718096]">{shouldReceive ? "Tem a receber" : "Precisa acertar"}</p><p className={`mt-0.5 text-sm font-black ${shouldReceive ? "text-[#178266]" : "text-[#bd4f43]"}`}>{displayCents(Math.abs(balanceCents))}</p></div>
  );
}

function EmptySettlement({ participantCount }: { participantCount: number }) {
  return (
    <section className="mt-5 grid min-h-72 place-items-center rounded-[24px] border border-dashed border-[#d9e0ea] bg-[#ffffff] p-8 text-center">
      <div className="max-w-md">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#eaf0ff] text-[#3767e8]">{participantCount < 2 ? <UsersRound size={24} /> : <ReceiptText size={24} />}</span>
        <h2 className="mt-4 text-lg font-extrabold text-[#132743]">{participantCount < 2 ? "O acerto começa com outra pessoa" : "Nada para acertar neste ciclo"}</h2>
        <p className="mt-2 text-sm leading-6 text-[#65738a]">{participantCount < 2 ? "Convide seu par em Nosso espaço. Depois, cada saída poderá ser classificada como pessoal ou nossa." : "Classifique as saídas pagas em Meu, de quem participa ou Nosso. Quando alguém adiantar uma parte do outro, o resumo aparecerá aqui."}</p>
        <Link href={participantCount < 2 ? "/dashboard/workspace" : "/dashboard/transactions?new=1"} className="mt-5 inline-flex h-11 items-center justify-center rounded-xl bg-[#132743] px-5 text-sm font-extrabold text-[#ffffff] transition hover:bg-[#1d385b]">{participantCount < 2 ? "Gerenciar nosso espaço" : "Adicionar movimentação"}</Link>
      </div>
    </section>
  );
}

function initials(name: string) {
  return name.replace("(você)", "").trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "?";
}
