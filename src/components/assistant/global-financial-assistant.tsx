"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  Bot,
  CheckCircle2,
  CircleHelp,
  Flag,
  Loader2,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { CurrencyInput } from "@/components/ui/currency-input";
import { useFinance } from "@/hooks/use-finance";
import {
  ASSISTANT_QUESTION_GROUPS,
  ASSISTANT_QUICK_QUESTIONS,
  buildProactiveMessages,
  answerWithoutAI,
} from "@/lib/assistant/engine";
import { FinancialGoal } from "@/lib/assistant/types";
import {
  deleteFinancialGoal,
  getFinancialGoals,
  saveFinancialGoal,
} from "@/actions/goal-actions";
import { formatCurrency, formatDate } from "@/lib/utils";
import { getLocalDateKey } from "@/lib/finance/date";
import { calculateGoalContributionPlan } from "@/lib/finance/goals";
import { summarizeAccountBalances } from "@/lib/finance/account-balances";
import {
  completeTransactionCommand,
  parseTransactionCommand,
  ParsedTransactionCommand,
  TransactionCommandDraft,
} from "@/lib/assistant/transaction-command";

type ChatMessage = { role: "assistant" | "user"; text: string };

export function GlobalFinancialAssistant() {
  const pathname = usePathname();
  const {
    transactions,
    snapshotTransactions,
    accountBalances,
    loading,
    dateRange,
    cycleRange,
    addTransaction,
    ensureRangeLoaded,
    loadAllTransactions,
  } = useFinance();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"chat" | "goals">("chat");
  const [assistantPeriod, setAssistantPeriod] = useState<
    "current" | "custom" | "previous" | "all"
  >("current");
  const [customRange, setCustomRange] = useState(dateRange);
  const [goals, setGoals] = useState<FinancialGoal[]>([]);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      text: "Pergunte sobre suas contas ou registre naturalmente: “gastei 20 reais com lanche hoje” e “recebi 30 reais hoje”. Toque em “Como usar” para ver exemplos.",
    },
  ]);
  const [saving, setSaving] = useState(false);
  const [answering, setAnswering] = useState(false);
  const [pendingTransaction, setPendingTransaction] =
    useState<TransactionCommandDraft | null>(null);
  const answeringRef = useRef(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [goalForm, setGoalForm] = useState({
    name: "",
    targetAmount: "",
    currentAmount: "",
    targetDate: "",
  });
  const todayKey = getLocalDateKey(new Date());
  const activeAccounts = useMemo(
    () => accountBalances.filter((account) => !account.archivedAt),
    [accountBalances],
  );
  const availableBalance = useMemo(
    () => summarizeAccountBalances(activeAccounts).total,
    [activeAccounts],
  );

  async function loadGoals() {
    try {
      setGoals((await getFinancialGoals()) as FinancialGoal[]);
    } catch {
      setGoals([]);
    }
  }
  useEffect(() => {
    loadGoals();
  }, []);
  const proactive = useMemo(
    () => buildProactiveMessages(transactions, goals),
    [transactions, goals],
  );
  const merchantQuestions = useMemo(
    () =>
      [
        ...new Set(
          snapshotTransactions
            .filter((item) => item.type === "expense")
            .map((item) => item.description.trim())
            .filter(Boolean),
        ),
      ]
        .slice(0, 2)
        .map((description) => `Quanto gastei em ${description}?`),
    [snapshotTransactions],
  );
  const assistantRange = useMemo(() => {
    if (assistantPeriod === "custom") return customRange;
    if (assistantPeriod === "previous")
      return {
        from: shiftMonth(cycleRange.from, -1),
        to: shiftMonth(cycleRange.to, -1),
      };
    if (assistantPeriod === "all") {
      const dates = snapshotTransactions
        .map((item) => item.dueDate)
        .filter(Boolean)
        .sort();
      return {
        from: dates[0] || cycleRange.from,
        to: dates.at(-1) || cycleRange.to,
      };
    }
    return cycleRange;
  }, [assistantPeriod, customRange, cycleRange, snapshotTransactions]);
  const currentOpinion = proactive[0];

  useEffect(() => {
    if (assistantPeriod === "all") {
      void loadAllTransactions();
      return;
    }
    if (assistantPeriod === "custom" || assistantPeriod === "previous") {
      void ensureRangeLoaded(assistantRange);
    }
  }, [
    assistantPeriod,
    assistantRange,
    ensureRangeLoaded,
    loadAllTransactions,
  ]);

  useEffect(() => {
    if (!currentOpinion || loading) return;
    const key = `assistant-opinion:${pathname}:${currentOpinion.id}`;
    if (!sessionStorage.getItem(key)) sessionStorage.setItem(key, "seen");
  }, [currentOpinion, loading, pathname]);

  function ask(event: FormEvent) {
    event.preventDefault();
    answerQuestion(question);
  }

  function answerQuestion(value: string) {
    const clean = value.trim();
    if (!clean || answeringRef.current) return;
    answeringRef.current = true;
    setMessages((items) => [...items, { role: "user", text: clean }]);
    setQuestion("");
    setAnswering(true);
    if (pendingTransaction) {
      const completed = completeTransactionCommand(pendingTransaction, clean);
      if (completed.missing.length > 0) {
        setPendingTransaction(completed);
        setMessages((items) => [
          ...items,
          { role: "assistant", text: clarificationPrompt(completed) },
        ]);
        setAnswering(false);
        answeringRef.current = false;
        return;
      }
      setPendingTransaction(null);
      void registerTransactionCommand(completed.command);
      return;
    }
    const parsed = parseTransactionCommand(clean);
    if (parsed) {
      if (parsed.missing.length > 0) {
        setPendingTransaction(parsed);
        setMessages((items) => [
          ...items,
          { role: "assistant", text: clarificationPrompt(parsed) },
        ]);
        setAnswering(false);
        answeringRef.current = false;
        return;
      }
      void registerTransactionCommand(parsed.command);
      return;
    }
    window.setTimeout(() => {
      const answer = answerWithoutAI(clean, transactions, goals, {
        allTransactions: snapshotTransactions,
        availableBalance: activeAccounts.length
          ? availableBalance
          : undefined,
        range: assistantRange,
      });
      setMessages((items) => [...items, { role: "assistant", text: answer }]);
      setAnswering(false);
      answeringRef.current = false;
    }, 280);
  }

  async function registerTransactionCommand(command: ParsedTransactionCommand) {
    try {
      const result = await addTransaction({
        ...command,
        barCode: "",
        observation: "",
        isRecurrent: false,
        recurrenceMonths: 12,
      });
      const typeLabel = command.type === "income" ? "Entrada" : "Saída";
      const statusLabel =
        command.status === "pending"
          ? command.type === "income"
            ? "a receber"
            : "a pagar"
          : command.type === "income"
            ? "recebida"
            : "paga";
      const response = result?.success
        ? `${typeLabel} registrada: ${command.description}, ${formatCurrency(command.amount)}, em ${command.dueDate.split("-").reverse().join("/")} (${statusLabel}).`
        : "Não consegui registrar esse lançamento. O banco pode estar temporariamente indisponível; tente novamente depois.";
      setMessages((items) => [...items, { role: "assistant", text: response }]);
    } catch {
      setMessages((items) => [
        ...items,
        {
          role: "assistant",
          text: "Não consegui acessar o banco agora. Nenhum lançamento foi confirmado.",
        },
      ]);
    } finally {
      setAnswering(false);
      answeringRef.current = false;
    }
  }

  async function createGoal(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    const result = await saveFinancialGoal({
      ...goalForm,
      targetAmount: Number(goalForm.targetAmount),
      currentAmount: Number(goalForm.currentAmount),
    });
    setSaving(false);
    if (!result.success) return alert(result.error);
    setGoalForm({
      name: "",
      targetAmount: "",
      currentAmount: "",
      targetDate: "",
    });
    setShowGoalForm(false);
    await loadGoals();
  }

  async function removeGoal(id: string) {
    if (!confirm("Excluir esta meta?")) return;
    await deleteFinancialGoal(id);
    await loadGoals();
  }

  async function addGoalContribution(goal: FinancialGoal) {
    const raw = prompt(`Quanto deseja adicionar à meta “${goal.name}”?`);
    if (!raw) return;
    const contribution = Number(raw.replace(",", "."));
    if (!Number.isFinite(contribution) || contribution <= 0)
      return alert("Informe um valor válido.");
    await saveFinancialGoal(
      {
        name: goal.name,
        targetAmount: goal.targetAmount,
        currentAmount: Math.min(
          goal.targetAmount,
          goal.currentAmount + contribution,
        ),
        targetDate: goal.targetDate,
      },
      goal.id,
    );
    await loadGoals();
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label={
          currentOpinion
            ? `Assistente: ${currentOpinion.title}`
            : "Abrir assistente financeiro"
        }
        title={
          currentOpinion
            ? "Tenho uma opinião sobre suas contas"
            : "Abrir assistente"
        }
        className={`fixed bottom-20 right-4 z-[55] flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#4b76ec] to-[#2854cf] text-[#fff] shadow-xl shadow-blue-950/25 transition-transform hover:scale-105 lg:bottom-5 lg:right-6 ${currentOpinion && !loading ? "assistant-nudge" : ""}`}
      >
        <Bot size={22} />
        {currentOpinion && !loading && (
          <>
            <span
              className={`absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full border-2 border-white ${currentOpinion.severity === "critical" ? "bg-red-500" : "bg-amber-400"}`}
            />
            <span
              className={`absolute -right-1 -top-1 h-3.5 w-3.5 animate-ping rounded-full opacity-60 ${currentOpinion.severity === "critical" ? "bg-red-500" : "bg-amber-400"}`}
            />
          </>
        )}
      </button>

      {open && (
        <aside
          className="fixed inset-0 z-[100] flex items-end justify-end bg-[#25222e]/15 sm:p-4 lg:p-6"
          onClick={() => setOpen(false)}
        >
          <div
            className="financial-assistant flex h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-[#d6d1dc] bg-[#f3f0f6] shadow-[0_30px_80px_-28px_rgba(28,24,48,.45)] sm:h-[min(760px,88dvh)] sm:max-w-[500px] sm:rounded-3xl"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="assistant-header shrink-0 border-b border-[#ddd8e2] bg-[#faf8fc] p-4">
              <div className="flex items-center gap-2">
                <div className="rounded-xl bg-[#e8e3ff] p-2 text-[#5b52db]">
                  <Bot size={22} />
                </div>
                <div className="min-w-0">
                  <h2 className="font-bold text-white">Assistente Controle</h2>
                  <p className="truncate text-[11px] text-slate-400">
                    Ciclo {formatDate(cycleRange.from)}–{formatDate(cycleRange.to)} ·{" "}
                    {dateRange.from.slice(8, 10)}/{dateRange.from.slice(5, 7)}–
                    {dateRange.to.slice(8, 10)}/{dateRange.to.slice(5, 7)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHelp((value) => !value)}
                  className="ml-auto flex items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-bold text-[#267c90] hover:bg-[#e4f4f7]"
                >
                  <CircleHelp size={14} /> {showHelp ? "Fechar" : "Como usar"}
                </button>
                <button
                  onClick={() => setOpen(false)}
                  className="rounded-lg p-2 text-[#71747d] hover:bg-[#ebe8ef] hover:text-[#292a30]"
                >
                  <X size={19} />
                </button>
              </div>
              <div className="assistant-tabs mt-4 grid grid-cols-2 rounded-xl border border-[#dfdbe4] bg-[#ebe8ef] p-1">
                <button
                  onClick={() => setTab("chat")}
                  className={`rounded-lg py-2 text-xs font-bold ${tab === "chat" ? "bg-white text-[#292a30] shadow-sm" : "text-[#92949b]"}`}
                >
                  Conversa
                </button>
                <button
                  onClick={() => setTab("goals")}
                  className={`rounded-lg py-2 text-xs font-bold ${tab === "goals" ? "bg-white text-[#292a30] shadow-sm" : "text-[#92949b]"}`}
                >
                  Objetivos ({goals.length})
                </button>
              </div>
            </header>

            {tab === "chat" ? (
              <>
                <div className="custom-scrollbar flex-1 space-y-3 overflow-y-auto p-4">
                  <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Analisando
                    </span>
                    <select
                      value={assistantPeriod}
                      onChange={(event) =>
                        setAssistantPeriod(
                          event.target.value as
                            "current" | "custom" | "previous" | "all",
                        )
                      }
                      className="h-8 rounded-lg border border-white/10 bg-[#151a26] px-2 text-xs font-semibold text-slate-200 outline-none"
                    >
                      <option value="current">Meu ciclo</option>
                      <option value="custom">Personalizado</option>
                      <option value="previous">Ciclo anterior</option>
                      <option value="all">Todo o histórico</option>
                    </select>
                    <span className="text-[10px] text-slate-500">
                      {assistantRange.from.split("-").reverse().join("/")}–
                      {assistantRange.to.split("-").reverse().join("/")}
                    </span>
                    {assistantPeriod === "custom" && (
                      <div className="grid w-full grid-cols-2 gap-2">
                        <input
                          aria-label="Início"
                          type="date"
                          value={customRange.from}
                          onChange={(event) =>
                            setCustomRange((range) => ({
                              ...range,
                              from: event.target.value,
                            }))
                          }
                          className="h-8 w-full rounded-lg border border-white/10 bg-[#151a26] px-2 text-[11px] text-slate-200"
                        />
                        <input
                          aria-label="Fim"
                          type="date"
                          value={customRange.to}
                          onChange={(event) =>
                            setCustomRange((range) => ({
                              ...range,
                              to: event.target.value,
                            }))
                          }
                          className="h-8 w-full rounded-lg border border-white/10 bg-[#151a26] px-2 text-[11px] text-slate-200"
                        />
                      </div>
                    )}
                  </div>
                  {showHelp && (
                    <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.035] p-3">
                      <div>
                        <p className="text-xs font-bold text-white">
                          Como adicionar movimentações
                        </p>
                        <p className="mt-1 text-[11px] leading-5 text-slate-400">
                          Use:{" "}
                          <span className="text-blue-300">
                            tipo + valor + nome + data + status
                          </span>
                          . Se faltar nome, data ou status, eu pergunto antes de
                          salvar.
                        </p>
                      </div>
                      <HelpSection
                        title="Saídas"
                        text="Comandos aceitos: adiciona, adicione, coloca, coloque, registra, registre, lança, lance, anota, anote, saída, paguei, gastei, comprei, vou pagar e tenho que pagar."
                        examples={[
                          "Adiciona 28,99 de Uber para 25 de setembro como pendente",
                          "Paguei 377 de cartão hoje",
                          "Tenho que pagar 100 de internet amanhã",
                        ]}
                      />
                      <HelpSection
                        title="Entradas"
                        text="Comandos aceitos: entrada, recebi, recebeu, entrou, ganhei, caiu, vou receber e a receber."
                        examples={[
                          "Recebi 2.000 de salário hoje",
                          "Entrada de 500 de freela em 25/09/2026, pendente",
                          "Vou receber 300 de cliente amanhã",
                        ]}
                      />
                      <HelpSection
                        title="Datas e status"
                        text="Datas aceitas: hoje, amanhã, ontem, 25/09, 25/09/2026 ou 25 de setembro. Status aceitos: pago, paga, recebido, recebida, pendente, a pagar e a receber."
                        examples={[]}
                      />
                      <p className="text-[10px] leading-4 text-amber-200/80">
                        Valores aceitos: 28,99; 28.99; 1.234,56 ou R$ 1.234,56.
                        Nunca use a data como nome: informe, por exemplo,
                        “salário”, “Uber” ou “internet”.
                      </p>
                      <p className="border-t border-white/10 pt-3 text-xs font-bold text-white">
                        Tudo que você pode perguntar
                      </p>
                      {ASSISTANT_QUESTION_GROUPS.map((group) => (
                        <div key={group.title}>
                          <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            {group.title}
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {group.questions.map((item) => (
                              <button
                                key={item}
                                type="button"
                                disabled={answering}
                                onClick={() => {
                                  answerQuestion(item);
                                  setShowHelp(false);
                                }}
                                className="rounded-lg border border-[#d9d5de] bg-[#f9f7fb] px-2.5 py-2 text-left text-[11px] text-[#4b4d54] hover:border-[#bdb5f5] hover:bg-[#eef3ff] hover:text-[#5148ce] disabled:opacity-40"
                              >
                                {item}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                      <div>
                        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Suas compras
                        </p>
                        <p className="mb-2 text-[11px] leading-4 text-slate-400">
                          Digite “quanto gastei em” e o nome de qualquer compra.
                          Erros pequenos de escrita também são reconhecidos.
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {merchantQuestions.map((item) => (
                            <button
                              key={item}
                              type="button"
                              onClick={() => {
                                answerQuestion(item);
                                setShowHelp(false);
                              }}
                              className="rounded-lg border border-[#d6d0fa] bg-[#eef3ff] px-2.5 py-2 text-left text-[11px] font-medium text-[#5b52db] hover:border-[#bdb5f5] hover:bg-[#d9ebe6]"
                            >
                              {item}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                  {proactive.slice(0, 3).map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-2xl border p-3 ${item.severity === "critical" ? "border-[#f6c5c1] bg-[#fff0ef]" : "border-[#ead5aa] bg-[#fff8e9]"}`}
                    >
                      <p className="text-xs font-bold text-white">
                        {item.title}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-slate-400">
                        {item.body}
                      </p>
                      {item.action && (
                        <p className="mt-2 text-xs font-semibold text-[#5b52db]">
                          → {item.action}
                        </p>
                      )}
                    </div>
                  ))}
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {ASSISTANT_QUICK_QUESTIONS.map((item) => (
                      <button
                        key={item}
                        type="button"
                        disabled={answering}
                        onClick={() => answerQuestion(item)}
                        className="shrink-0 rounded-full border border-[#d6d0fa] bg-[#eef3ff] px-3 py-2 text-[11px] font-semibold text-[#5b52db] transition-colors hover:border-[#bdb5f5] hover:bg-[#d9ebe6] disabled:opacity-50"
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                  {messages.map((message, index) => (
                    <div
                      key={index}
                      className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === "user" ? "ml-auto bg-blue-700 text-white" : "border border-white/10 bg-white/[0.05] text-slate-200"}`}
                    >
                      {message.text}
                    </div>
                  ))}
                  {answering && (
                    <div className="flex max-w-[88%] items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3 text-sm text-slate-400">
                      <Loader2 className="animate-spin" size={15} /> Conferindo
                      seus lançamentos...
                    </div>
                  )}
                </div>
                <form
                  onSubmit={ask}
                  className="assistant-composer flex shrink-0 gap-2 border-t border-[#dcd7e1] bg-[#faf8fc] p-4"
                >
                  <input
                    disabled={answering}
                    value={question}
                    onChange={(event) => setQuestion(event.target.value)}
                    placeholder="Ex.: gastei 20 reais com lanche hoje"
                    className="h-12 min-w-0 flex-1 rounded-xl border border-[#dedce1] bg-white px-4 text-sm text-[#292a30] outline-none focus:border-[#4f9a8d] focus:ring-2 focus:ring-[#3767e8]/10 disabled:opacity-60"
                  />
                  <button
                    disabled={answering || !question.trim()}
                    className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#3767e8] text-[#fff] disabled:bg-[#d7e2ff] disabled:text-[#756ce0] disabled:opacity-100"
                  >
                    {answering ? (
                      <Loader2 className="animate-spin" size={18} />
                    ) : (
                      <Send size={18} />
                    )}
                  </button>
                </form>
              </>
            ) : (
              <div className="custom-scrollbar flex-1 overflow-y-auto p-4">
                <button
                  onClick={() => setShowGoalForm((value) => !value)}
                  className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white"
                >
                  <Plus size={17} /> Novo objetivo
                </button>
                {showGoalForm && (
                  <form
                    onSubmit={createGoal}
                    className="mb-4 space-y-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4"
                  >
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-bold text-slate-300">
                        Nome do objetivo
                      </span>
                      <input
                        required
                        placeholder="Ex.: Meu carro"
                        value={goalForm.name}
                        onChange={(e) =>
                          setGoalForm({ ...goalForm, name: e.target.value })
                        }
                        className="h-11 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-sm text-white"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <label>
                        <span className="mb-1 block text-[11px] font-bold text-slate-300">
                          Quanto custa?
                        </span>
                        <CurrencyInput
                          required
                          placeholder="Ex.: 10.000"
                          value={goalForm.targetAmount}
                          onValueChange={(targetAmount) =>
                            setGoalForm({
                              ...goalForm,
                              targetAmount,
                            })
                          }
                          className="h-11 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-sm text-white"
                        />
                      </label>
                      <label>
                        <span className="mb-1 block text-[11px] font-bold text-slate-300">
                          Quanto já guardou?
                        </span>
                        <CurrencyInput
                          placeholder="Deixe vazio se for R$ 0"
                          value={goalForm.currentAmount}
                          onValueChange={(currentAmount) =>
                            setGoalForm({
                              ...goalForm,
                              currentAmount,
                            })
                          }
                          className="h-11 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-xs text-white"
                        />
                      </label>
                    </div>
                    <p className="text-[10px] leading-4 text-slate-500">
                      O valor já guardado é o dinheiro que você possui hoje
                      reservado especificamente para este objetivo.
                    </p>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-bold text-slate-300">
                        Quero alcançar até
                      </span>
                      <input
                        required
                        type="date"
                        value={goalForm.targetDate}
                        onChange={(e) =>
                          setGoalForm({
                            ...goalForm,
                            targetDate: e.target.value,
                          })
                        }
                        className="h-11 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-sm text-white"
                      />
                    </label>
                    <button
                      disabled={saving}
                      className="h-11 w-full rounded-xl bg-emerald-500 font-bold text-slate-950"
                    >
                      {saving ? (
                        <Loader2 className="mx-auto animate-spin" size={18} />
                      ) : (
                        "Criar objetivo"
                      )}
                    </button>
                  </form>
                )}
                <div className="space-y-3">
                  {goals.map((goal) => {
                    const progress = Math.min(
                      100,
                      (goal.currentAmount / goal.targetAmount) * 100,
                    );
                    const contributionPlan = calculateGoalContributionPlan(
                      goal,
                      todayKey,
                    );
                    return (
                      <div
                        key={goal.id}
                        className="rounded-2xl border border-white/10 bg-white/[0.035] p-4"
                      >
                        <div className="flex items-start gap-3">
                          <Flag className="mt-0.5 text-blue-400" size={18} />
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-white">{goal.name}</p>
                            <p className="mt-1 text-xs text-slate-400">
                              {formatCurrency(goal.currentAmount)} de{" "}
                              {formatCurrency(goal.targetAmount)}
                            </p>
                          </div>
                          <button
                            onClick={() => removeGoal(goal.id)}
                            className="text-slate-600 hover:text-red-400"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-400"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                        <div className="mt-2 flex items-center justify-between">
                          <p className="flex items-center gap-1 text-[11px] text-slate-500">
                            {progress >= 100 && (
                              <CheckCircle2
                                className="text-emerald-400"
                                size={12}
                              />
                            )}
                            {progress.toFixed(0)}% · até{" "}
                            {goal.targetDate.split("-").reverse().join("/")}
                          </p>
                          {progress < 100 && (
                            <button
                              onClick={() => addGoalContribution(goal)}
                              className="text-[11px] font-bold text-emerald-300 hover:text-emerald-200"
                            >
                              + Registrar aporte
                            </button>
                          )}
                        </div>
                        <p className="mt-2 rounded-xl bg-[#eef3ff] px-3 py-2 text-[11px] font-semibold text-[#5148ce]">
                          {contributionPlan.status === "completed"
                            ? "Objetivo alcançado."
                            : contributionPlan.status === "overdue"
                              ? `Prazo vencido · faltam ${formatCurrency(contributionPlan.remainingAmount)}`
                              : contributionPlan.monthsRemaining === 1
                                ? `Para chegar lá: guarde ${formatCurrency(contributionPlan.monthlyAmount)} neste mês.`
                                : `Para chegar lá: guarde ${formatCurrency(contributionPlan.monthlyAmount)} por mês durante ${contributionPlan.monthsRemaining} meses.`}
                        </p>
                      </div>
                    );
                  })}
                  {!goals.length && (
                    <p className="py-10 text-center text-sm text-slate-500">
                      Crie uma meta e eu calculo quanto guardar por mês.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </aside>
      )}
    </>
  );
}

function clarificationPrompt(draft: TransactionCommandDraft) {
  const needsDescription = draft.missing.includes("description");
  const needsDate = draft.missing.includes("date");
  const needsStatus = draft.missing.includes("status");
  if (draft.missing.length > 1) {
    const fields = [
      needsDescription ? "o nome/descrição" : "",
      needsDate ? "a data" : "",
      needsStatus
        ? draft.command.type === "income"
          ? "se foi recebida ou está pendente"
          : "se foi paga ou está pendente"
        : "",
    ].filter(Boolean);
    return `Antes de registrar, informe ${fields.join(", ").replace(/, ([^,]*)$/, " e $1")}. Ex.: “${needsDescription ? "Uber, " : ""}${needsDate ? "25/09/2026, " : ""}${needsStatus ? "pendente" : ""}”.`;
  }
  if (needsDescription) {
    return "Qual é o nome ou a descrição dessa movimentação? Ex.: “salário”, “Uber” ou “internet”.";
  }
  if (needsDate) {
    return "Para qual data é esse lançamento? Ex.: “25/09/2026”, “hoje” ou “amanhã”.";
  }
  return draft.command.type === "income"
    ? "Essa entrada já foi recebida ou ainda está pendente?"
    : "Essa despesa já foi paga ou ainda está pendente?";
}

function HelpSection({
  title,
  text,
  examples,
}: {
  title: string;
  text: string;
  examples: string[];
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-black/15 p-3">
      <p className="text-[10px] font-bold uppercase tracking-wider text-blue-300">
        {title}
      </p>
      <p className="mt-1 text-[11px] leading-5 text-slate-400">{text}</p>
      {examples.map((example) => (
        <p key={example} className="mt-1 text-[11px] text-slate-200">
          • {example}
        </p>
      ))}
    </div>
  );
}

function shiftMonth(key: string, offset: number) {
  const [year, month, day] = key.split("-").map(Number);
  const target = new Date(year, month - 1 + offset, 1);
  const lastDay = new Date(
    target.getFullYear(),
    target.getMonth() + 1,
    0,
  ).getDate();
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}-${String(Math.min(day, lastDay)).padStart(2, "0")}`;
}
