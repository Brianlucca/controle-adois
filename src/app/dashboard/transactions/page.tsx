"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useFinance } from "@/hooks/use-finance";
import { Button } from "@/components/ui/button";
import { useAppFeedback } from "@/components/ui/app-feedback-provider";
import { Plus, Loader2, X, TrendingUp, Upload } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { TransactionsFilters } from "@/components/finance/transactions-filters";
import { InvestmentRedemptionModalContent } from "@/components/finance/investment-redemption-modal-content";
import { TransactionDetailsModalContent } from "@/components/finance/transaction-details-modal-content";
import { TransactionFormModalContent } from "@/components/finance/transaction-form-modal-content";
import { TransactionList } from "@/components/finance/transaction-list";
import { TransactionsSummaryCards } from "@/components/finance/transactions-summary-cards";
import { RecurrencesModal } from "@/components/finance/recurrences-modal";
import { usePreferences } from "@/contexts/preferences-context";
import {
  useWorkspace,
  type WorkspaceParticipant,
} from "@/contexts/workspace-context";
import { getFinancialCategories } from "@/actions/category-actions";
import { getFinancialGoals } from "@/actions/goal-actions";
import { getRecurringTransactions } from "@/actions/finance-actions";
import { getBahiaDateKey, getLocalDateKey } from "@/lib/finance/date";
import { moneyToCents } from "@/lib/finance/expense-splits";
import { summarizeAccountBalances } from "@/lib/finance/account-balances";
import { getRemainingRecurrenceMonths } from "@/lib/finance/transaction-records";
import type { FinancialAccountOption } from "@/lib/finance/account-types";
import { parseTransactionsWorkbook } from "@/lib/finance/import-transactions";
import {
  calculateFinanceOverview,
  filterAndSortTransactions,
} from "@/lib/finance/transaction-calculations";
import {
  calculateFinancialPosition,
  calculatePeriodFinancialPosition,
} from "@/lib/finance/financial-position";
import type { FinancialGoal } from "@/lib/finance/goal-types";
import {
  calculateFinancialGoalProgress,
  calculateGoalFundingCycleTotals,
  calculateGoalFundingGuidance,
} from "@/lib/finance/goals";
import {
  Transaction,
  TransactionFormData,
  TransactionSortMode,
  TransactionStatusFilter,
  TransactionTypeFilter,
} from "@/lib/types";
import {
  INCOME_CATEGORIES,
} from "@/lib/finance/categories";
import {
  buildFinancialCategoryCatalog,
  uniqueCategoryNames,
} from "@/lib/finance/category-catalog";
import type { FinancialCategory } from "@/lib/finance/category-types";
import {
  FINANCIAL_CATEGORIES_CHANGED_EVENT,
  FINANCIAL_GOALS_CHANGED_EVENT,
} from "@/lib/finance/events";

const DEFAULT_EXPENSE_CATEGORIES = buildFinancialCategoryCatalog([]);

const ITEMS_PER_PAGE = 15;

export default function TransactionsPage() {
  const { confirm, notify } = useAppFeedback();
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    transactions,
    snapshotTransactions,
    accountBalances,
    accountBalancesLoading,
    loading,
    user,
    addTransaction,
    editTransaction,
    deleteTransaction,
    deleteRecurrence,
    updateTransactionStatus,
    importTransactions,
    dateRange,
    setDateRange,
    cycleRange,
    cycleStartDay,
    resetToFinancialCycle,
    saveFinancialCycle,
  } = useFinance();
  const { hideValues, toggleHideValues } = usePreferences();
  const { activeWorkspace } = useWorkspace();
  const accountOptions = useMemo<FinancialAccountOption[]>(
    () =>
      accountBalances
        .filter((account) => !account.archivedAt)
        .map(
          ({ id, name, institutionName, type, ownership, ownerUserId }) => ({
            id,
            name,
            institutionName,
            type,
            ownership,
            ownerUserId,
          }),
        )
        .sort((left, right) => left.name.localeCompare(right.name, "pt-BR")),
    [accountBalances],
  );
  const [categoryCatalog, setCategoryCatalog] = useState<FinancialCategory[]>(
    DEFAULT_EXPENSE_CATEGORIES,
  );
  const [categoryWorkspaceId, setCategoryWorkspaceId] = useState<string>();
  const [financialGoals, setFinancialGoals] = useState<FinancialGoal[]>([]);
  const activeCategoryCatalog =
    categoryWorkspaceId === activeWorkspace?.id
      ? categoryCatalog
      : DEFAULT_EXPENSE_CATEGORIES;
  const defaultExpenseCategoryName =
    activeCategoryCatalog.find((category) => category.id === "builtin-outros")
      ?.name || "Outros";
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

  const [isModalOpen, setIsModalOpen] = useState(
    () => searchParams.get("new") === "1",
  );
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isRedeemModalOpen, setIsRedeemModalOpen] = useState(false);
  const [selectedInvestmentId, setSelectedInvestmentId] = useState("");
  const [redeemAmount, setRedeemAmount] = useState("");
  const [isRedeeming, setIsRedeeming] = useState(false);

  const [filterTerm, setFilterTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Todas");
  const [statusFilter, setStatusFilter] =
    useState<TransactionStatusFilter>("all");
  const [typeFilter, setTypeFilter] =
    useState<TransactionTypeFilter>("all");
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [isImporting, setIsImporting] = useState(false);
  const [isRecurrencesOpen, setIsRecurrencesOpen] = useState(false);
  const [recurrenceTransactions, setRecurrenceTransactions] = useState<Transaction[]>([]);
  const [loadingRecurrences, setLoadingRecurrences] = useState(false);
  const [recurrencesWorkspaceId, setRecurrencesWorkspaceId] = useState<string>();
  const [sortMode, setSortMode] = useState<TransactionSortMode>("priority");
  const [categoryRefreshKey, setCategoryRefreshKey] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const todayKey = getLocalDateKey(new Date());

  const loadRecurrences = async () => {
    setLoadingRecurrences(true);
    const result = await getRecurringTransactions();
    if (result.success) {
      setRecurrenceTransactions(result.transactions);
      setRecurrencesWorkspaceId(activeWorkspace?.id);
    }
    setLoadingRecurrences(false);
  };

  const openRecurrences = () => {
    setIsRecurrencesOpen(true);
    if (recurrencesWorkspaceId !== activeWorkspace?.id) void loadRecurrences();
  };

  const [uiDateRange, setUiDateRange] = useState(dateRange);

  useEffect(() => {
    setUiDateRange(dateRange);
  }, [dateRange]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    filterTerm,
    selectedCategory,
    statusFilter,
    typeFilter,
    uiDateRange,
  ]);

  useEffect(() => {
    const refreshCategories = () => setCategoryRefreshKey((current) => current + 1);
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") refreshCategories();
    };
    window.addEventListener(FINANCIAL_CATEGORIES_CHANGED_EVENT, refreshCategories);
    window.addEventListener("focus", refreshCategories);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.removeEventListener(FINANCIAL_CATEGORIES_CHANGED_EVENT, refreshCategories);
      window.removeEventListener("focus", refreshCategories);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);

  useEffect(() => {
    const workspaceId = activeWorkspace?.id;
    if (!workspaceId) return;
    let active = true;
    void (async () => {
      let result = await getFinancialCategories(workspaceId);
      if (!result.success && result.error === "workspace_changed") {
        await new Promise((resolve) => window.setTimeout(resolve, 350));
        result = await getFinancialCategories(workspaceId);
      }
      if (!active) return;
      if (result.success) setCategoryCatalog(result.categories);
      setCategoryWorkspaceId(workspaceId);
    })();
    return () => {
      active = false;
    };
  }, [activeWorkspace?.id, categoryRefreshKey]);

  const loadFinancialGoals = useCallback(async () => {
    const workspaceId = activeWorkspace?.id;
    if (!workspaceId) {
      setFinancialGoals([]);
      return;
    }
    let result = await getFinancialGoals(workspaceId);
    if (!result.success && result.error === "workspace_changed") {
      await new Promise((resolve) => window.setTimeout(resolve, 300));
      result = await getFinancialGoals(workspaceId);
    }
    if (result.success) setFinancialGoals(result.goals);
  }, [activeWorkspace?.id]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadFinancialGoals(), 0);
    const refreshGoals = () => void loadFinancialGoals();
    window.addEventListener(FINANCIAL_GOALS_CHANGED_EVENT, refreshGoals);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(FINANCIAL_GOALS_CHANGED_EVENT, refreshGoals);
    };
  }, [loadFinancialGoals]);

  const handleAuthError = (response: unknown) => {
    if (
      typeof response === "object" &&
      response !== null &&
      "error" in response &&
      response.error === "unauthenticated"
    ) {
      router.push("/");
      return true;
    }
    return false;
  };

  const openNewTransactionModal = useCallback(() => {
    const defaultAccount =
      accountOptions.length === 1 && accountOptions[0].ownership !== "partner"
        ? accountOptions[0]
        : undefined;
    setSelectedTx(null);
    setIsEditing(false);
    setFormData({
      description: "",
      amount: "",
      category: defaultExpenseCategoryName,
      type: "expense",
      status: "paid",
      dueDate: getLocalDateKey(new Date()),
      barCode: "",
      observation: "",
      accountId: defaultAccount?.id || "",
      isRecurrent: false,
      recurrenceMonths: 12,
      ...defaultExpenseAllocation(participants, user?.uid, defaultAccount),
    });
    setIsModalOpen(true);
  }, [accountOptions, defaultExpenseCategoryName, participants, user?.uid]);

  useEffect(() => {
    if (searchParams.get("new") !== "1") return;
    openNewTransactionModal();
    router.replace("/dashboard/transactions", { scroll: false });
  }, [openNewTransactionModal, router, searchParams]);

  const openDetailsModal = (t: Transaction) => {
    setSelectedTx(t);
    setIsEditing(false);
    setIsModalOpen(true);
  };

  const prepareTransactionEdit = (target: Transaction) => {
    setSelectedTx(target);
    const selectedAccount = accountOptions.find(
      (account) => account.id === target.accountId,
    );
    const fundingSource = selectedAccount
      ? selectedAccount.ownership === "joint"
        ? "joint"
        : "participant"
      : target.fundingSource || "participant";
    setFormData({
      description: target.description,
      amount: target.amount.toString(),
      category: target.category,
      type: target.type,
      status: target.status,
      dueDate: target.dueDate.split("T")[0],
      barCode: target.barCode || "",
      observation: target.observation || "",
      accountId: target.accountId || "",
      isRecurrent: target.isRecurrent || false,
      recurrenceMonths: target.isRecurrent
        ? getRemainingRecurrenceMonths(
            target.recurrenceIndex,
            target.recurrenceTotal,
            target.recurrenceMonths,
          )
        : target.recurrenceMonths || 12,
      scope: target.scope || "individual",
      fundingSource,
      paidByUserId:
        fundingSource === "joint"
          ? undefined
          : selectedAccount?.ownerUserId ||
            target.paidByUserId ||
            user?.uid ||
            "",
      responsibleUserId:
        target.responsibleUserId || target.paidByUserId || user?.uid || "",
      beneficiaryUserIds:
        target.beneficiaryUserIds?.length
          ? target.beneficiaryUserIds
          : [user?.uid || ""].filter(Boolean),
      splitMethod: target.splitMethod || "equal",
      shares: (target.shares || []).map((share) => ({
        userId: share.userId,
        amount: (share.amountCents / 100).toFixed(2),
      })),
    });
    setIsEditing(true);
  };

  const [formData, setFormData] = useState<TransactionFormData>({
    description: "",
    amount: "",
    category: "Outros",
    type: "expense" as "income" | "expense",
    status: "paid" as "paid" | "pending",
    dueDate: getLocalDateKey(new Date()),
    barCode: "",
    observation: "",
    accountId: "",
    isRecurrent: false,
    recurrenceMonths: 12,
    scope: "individual",
    fundingSource: "participant",
    paidByUserId: undefined,
    responsibleUserId: "",
    beneficiaryUserIds: [],
    splitMethod: "equal",
    shares: [],
  });

  const currentCategoryNames = useMemo(
    () =>
      uniqueCategoryNames([
        ...activeCategoryCatalog.map((category) => category.name),
        ...INCOME_CATEGORIES,
      ]),
    [activeCategoryCatalog],
  );
  const filterCategories = useMemo(
    () => [
      "Todas",
      ...uniqueCategoryNames([
        ...currentCategoryNames,
        ...transactions.map((transaction) => transaction.category),
      ]),
    ],
    [currentCategoryNames, transactions],
  );
  const formCategories = useMemo(
    () => uniqueCategoryNames([...currentCategoryNames, formData.category]),
    [currentCategoryNames, formData.category],
  );

  useEffect(() => {
    if (
      selectedTx ||
      formData.type !== "expense" ||
      formData.responsibleUserId ||
      participants.length === 0
    ) {
      return;
    }
    setFormData((current) => ({
      ...current,
      ...defaultExpenseAllocation(participants, user?.uid),
    }));
  }, [formData.responsibleUserId, formData.type, participants, selectedTx, user?.uid]);

  const handleSaveWrapper = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.description || !formData.amount) return;

    let result;
    const amountNumber = Number(formData.amount);

    const payload = {
      ...formData,
      amount: amountNumber,
      shares: (formData.shares || []).map((share) => ({
        userId: share.userId,
        amountCents: moneyToCents(Number(share.amount)),
      })),
    };

    if (isEditing && selectedTx) {
      result = await editTransaction(selectedTx.id, {
        ...payload,
      });
    } else {
      result = await addTransaction(payload);
    }

    if (handleAuthError(result)) return;
    if (!result?.success) return;

    if (formData.isRecurrent) {
      setRecurrencesWorkspaceId(undefined);
    }

    if (
      !isEditing &&
      result?.success &&
      "count" in result &&
      Number(result.count) > 1
    ) {
      notify({
        title: "Recorrência criada",
        description: `${Number(result.count)} lançamentos recorrentes foram adicionados.`,
        tone: "success",
      });
    }

    setIsModalOpen(false);
    setIsEditing(false);
    setSelectedTx(null);
  };

  const handleDeleteWrapper = async (id: string) => {
    const transaction = snapshotTransactions.find((item) => item.id === id);
    const confirmed = await confirm({
      title: "Remover esta movimentação?",
      description: `“${transaction?.description || "Movimentação"}”${transaction ? `, no valor de ${formatCurrency(transaction.amount)},` : ""} deixará de aparecer no histórico.`,
      confirmLabel: "Remover movimentação",
      tone: "danger",
    });
    if (!confirmed) return;
    const result = await deleteTransaction(id);
    if (handleAuthError(result)) return;
    setSelectedTx(null);
    setIsModalOpen(false);
  };

  const handleDeleteRecurrenceWrapper = async (id: string) => {
    const confirmed = await confirm({
      title: "Encerrar esta recorrência?",
      description:
        "Somente os próximos lançamentos pendentes serão removidos. Tudo o que já foi pago continuará preservado.",
      confirmLabel: "Encerrar recorrência",
      tone: "warning",
    });
    if (!confirmed) return;

    const result = await deleteRecurrence(id);
    if (handleAuthError(result)) return;

    if (result?.success && "count" in result) {
      notify({
        title: "Recorrência encerrada",
        description: `${Number(result.count)} ${
          Number(result.count) === 1
            ? "lançamento pendente foi removido"
            : "lançamentos pendentes foram removidos"
        }.`,
        tone: "success",
      });
    }

    setSelectedTx(null);
    setIsModalOpen(false);
  };

  const handleStatusWrapper = async (
    id: string,
    newStatus: "paid" | "pending",
  ) => {
    const result = await updateTransactionStatus(id, newStatus);
    if (handleAuthError(result)) return;
    if (result.success && selectedTx) {
      setSelectedTx({ ...selectedTx, status: newStatus });
    }
  };

  const handleImportExcel = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    try {
      const buffer = await file.arrayBuffer();
      const { items: imported, hasSheets } =
        await parseTransactionsWorkbook(buffer);

      if (!hasSheets) {
        notify({
          title: "Arquivo sem planilhas",
          description: "Escolha um arquivo que tenha pelo menos uma aba para importar.",
          tone: "warning",
        });
        return;
      }

      if (imported.length === 0) {
        notify({
          title: "Nenhuma movimentação válida encontrada",
          description: "Confira as colunas e os valores da planilha antes de tentar novamente.",
          tone: "warning",
        });
        return;
      }

      const result = await importTransactions(imported);
      if (handleAuthError(result)) return;
      if (result?.success) {
        const importedCount =
          "count" in result ? result.count : imported.length;
        notify({
          title: "Importação concluída",
          description: `${importedCount} movimentações foram importadas.`,
          tone: "success",
        });
      }
    } catch {
      notify({
        title: "Não foi possível ler o arquivo",
        description:
          "Confira se ele tem colunas como Data, Descrição, Categoria, Tipo, Valor e Status.",
        tone: "error",
      });
    } finally {
      setIsImporting(false);
      event.target.value = "";
    }
  };

  const openRedeemInvestmentModal = (tx?: Transaction) => {
    const investment = tx
      ? investmentOptions.find((item) => item.id === tx.id)
      : investmentOptions[0];

    setSelectedTx(null);
    setIsEditing(false);
    setIsModalOpen(false);
    setSelectedInvestmentId(investment?.id || "");
    setRedeemAmount(
      investment?.remainingAmount ? String(investment.remainingAmount) : "",
    );
    setIsRedeemModalOpen(true);
  };

  const closeRedeemInvestmentModal = () => {
    setIsRedeemModalOpen(false);
    setSelectedInvestmentId("");
    setRedeemAmount("");
    setIsRedeeming(false);
  };

  const handleRedeemInvestment = async (e: React.FormEvent) => {
    e.preventDefault();

    const investment =
      investmentOptions.find((item) => item.id === selectedInvestmentId) ||
      investmentOptions[0];
    const amount = Number(redeemAmount);

    if (!investment || !amount || amount <= 0) return;

    const investedAmount = Number(investment.remainingAmount) || 0;
    let principalAmount = amount;
    let gainAmount = 0;

    if (amount > investedAmount) {
      const confirmed = await confirm({
        title: "O resgate inclui rendimento?",
        description: `O valor informado (${formatCurrency(amount)}) é maior que o saldo investido (${formatCurrency(investedAmount)}). Confirme se a diferença corresponde a ganho do investimento.`,
        confirmLabel: "Sim, houve ganho",
        tone: "primary",
      });

      if (!confirmed) return;

      principalAmount = investedAmount;
      gainAmount = amount - investedAmount;
    }

    setIsRedeeming(true);

    const principalResult = await addTransaction({
      description: `Resgate: ${investment.description}`,
      amount: principalAmount,
      category: "Investimento",
      type: "income",
      status: "paid",
      dueDate: todayKey,
      barCode: "",
      observation: `Resgate referente ao investimento de ${formatDate(
        investment.dueDate,
      )}.`,
      linkedInvestmentId: investment.id,
      isRecurrent: false,
      recurrenceMonths: 12,
    });

    if (handleAuthError(principalResult)) {
      setIsRedeeming(false);
      return;
    }

    if (!principalResult?.success) {
      setIsRedeeming(false);
      return;
    }

    if (gainAmount > 0) {
      const gainResult = await addTransaction({
        description: `Rendimento: ${investment.description}`,
        amount: gainAmount,
        category: "Rendimento de Investimento",
        type: "income",
        status: "paid",
        dueDate: todayKey,
        barCode: "",
        observation: `Ganho registrado automaticamente no resgate de ${formatCurrency(
          amount,
        )}.`,
        isRecurrent: false,
        recurrenceMonths: 12,
      });

      if (handleAuthError(gainResult)) {
        setIsRedeeming(false);
        return;
      }

      if (!gainResult?.success) {
        setIsRedeeming(false);
        return;
      }
    }

    closeRedeemInvestmentModal();
  };

  const displayValue = (val: number) => {
    return hideValues ? "••••••" : formatCurrency(val);
  };

  const filteredTransactions = useMemo(
    () =>
      filterAndSortTransactions(transactions, {
        filterTerm,
        selectedCategory,
        statusFilter,
        typeFilter,
        dateRange: uiDateRange,
        sortMode,
        todayKey,
      }),
    [
      transactions,
      filterTerm,
      selectedCategory,
      statusFilter,
      typeFilter,
      uiDateRange,
      sortMode,
      todayKey,
    ],
  );
  const overview = useMemo(
    () => calculateFinanceOverview(filteredTransactions, todayKey),
    [filteredTransactions, todayKey],
  );
  const assetOverview = useMemo(
    () => calculateFinanceOverview(snapshotTransactions, todayKey),
    [snapshotTransactions, todayKey],
  );
  const { income, expense } = overview;
  const { investmentOptions, netInvestments } = assetOverview;
  const activeAccounts = useMemo(
    () => accountBalances.filter((account) => !account.archivedAt),
    [accountBalances],
  );
  const currentAccountBalance = useMemo(
    () => summarizeAccountBalances(activeAccounts).total,
    [activeAccounts],
  );
  const goalFundingAccounts = useMemo(
    () => activeAccounts.filter((account) => account.type !== "investment"),
    [activeAccounts],
  );
  const goalFundingAccountBalance = useMemo(
    () => summarizeAccountBalances(goalFundingAccounts).total,
    [goalFundingAccounts],
  );
  const financialPosition = useMemo(
    () =>
      calculatePeriodFinancialPosition(
        snapshotTransactions,
        {
          todayKey,
          period: {
            from: uiDateRange.from,
            to: uiDateRange.to,
          },
          currentCycleStartKey: cycleRange.from,
          currentAccountBalance: activeAccounts.length
            ? currentAccountBalance
            : undefined,
        },
      ),
    [
      activeAccounts.length,
      currentAccountBalance,
      cycleRange.from,
      snapshotTransactions,
      todayKey,
      uiDateRange.from,
      uiDateRange.to,
    ],
  );
  const goalTodayKey = getBahiaDateKey(new Date());
  const goalFinancialPosition = useMemo(
    () =>
      calculateFinancialPosition(
        snapshotTransactions,
        goalTodayKey,
        cycleRange.to,
        goalFundingAccounts.length ? goalFundingAccountBalance : undefined,
      ),
    [
      goalFundingAccountBalance,
      goalFundingAccounts.length,
      cycleRange.to,
      goalTodayKey,
      snapshotTransactions,
    ],
  );
  const goalProgresses = useMemo(
    () =>
      financialGoals.map((goal) =>
        calculateFinancialGoalProgress(goal, goalTodayKey),
      ),
    [financialGoals, goalTodayKey],
  );
  const goalCycleTotals = useMemo(
    () => calculateGoalFundingCycleTotals(snapshotTransactions, cycleRange),
    [cycleRange, snapshotTransactions],
  );
  const goalFundingGuidance = useMemo(
    () =>
      calculateGoalFundingGuidance(goalProgresses, {
        todayKey: goalTodayKey,
        availableBalanceCents: Math.round(goalFinancialPosition.availableBalance * 100),
        projectedBalanceCents: Math.round(goalFinancialPosition.projectedBalance * 100),
        cycleMarginCents: goalCycleTotals.marginCents,
      }),
    [goalCycleTotals.marginCents, goalFinancialPosition, goalProgresses, goalTodayKey],
  );
  const selectedInvestment =
    investmentOptions.find((item) => item.id === selectedInvestmentId) ||
    investmentOptions[0];

  const handleCopy = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleDateSortToggle = () => {
    setSortMode((mode) => {
      if (mode === "priority") return "desc";
      if (mode === "desc") return "asc";
      return "priority";
    });
  };

  const totalPages = Math.ceil(filteredTransactions.length / ITEMS_PER_PAGE);
  const paginatedTransactions = useMemo(
    () =>
      filteredTransactions.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE,
      ),
    [currentPage, filteredTransactions],
  );

  return (
    <div className="transactions-page animate-in fade-in duration-500 pb-8">
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="app-kicker">Finanças do casal</p>
          <h1 className="app-title mt-1">Movimentações</h1>
          <p className="mt-2 max-w-xl text-[15px] text-[#68758a]">
            Acompanhe entradas, saídas e compromissos em um só lugar.
          </p>
        </div>

        <div className="hidden gap-2 lg:flex">
          <Button
            type="button"
            variant="outline"
            onClick={openRecurrences}
            className="h-10 px-3 text-[#526176]"
          >
            Recorrências
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={isImporting}
            className="h-10 px-3 text-[#526176]"
          >
            {isImporting ? (
              <Loader2 size={16} className="mr-2 animate-spin" />
            ) : (
              <Upload size={16} className="mr-2" />
            )}
            Importar
          </Button>

          {investmentOptions.length > 0 && (
            <Button
              type="button"
              variant="outline"
              onClick={() => openRedeemInvestmentModal()}
              className="h-10 px-3 text-[#526176]"
            >
              <TrendingUp size={16} className="mr-2" /> Resgatar
            </Button>
          )}

          <Button
            onClick={openNewTransactionModal}
            className="h-10 px-4"
          >
            <Plus size={18} className="mr-2" /> Adicionar movimentação
          </Button>
        </div>
      </div>

      <div className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1 lg:hidden">
        <Button type="button" variant="outline" onClick={openRecurrences} className="h-10 shrink-0 px-3 text-xs">
          Recorrências
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
          disabled={isImporting}
          className="h-10 shrink-0 px-3 text-xs"
        >
          {isImporting ? <Loader2 size={15} className="mr-1.5 animate-spin" /> : <Upload size={15} className="mr-1.5" />}
          Importar
        </Button>
        {investmentOptions.length > 0 && (
          <Button
            type="button"
            variant="outline"
            onClick={() => openRedeemInvestmentModal()}
            className="h-10 shrink-0 px-3 text-xs"
          >
            <TrendingUp size={15} className="mr-1.5" /> Resgatar
          </Button>
        )}
      </div>
      <TransactionsSummaryCards
        income={income}
        expense={expense}
        pendingIncome={financialPosition.scheduledIncome}
        pendingExpense={financialPosition.scheduledExpense}
        projectedBalance={financialPosition.projectedBalance}
        balance={financialPosition.availableBalance}
        openingBalance={financialPosition.openingProjectedBalance}
        isFuturePeriod={uiDateRange.from > todayKey}
        hideValues={hideValues}
        onToggleHideValues={toggleHideValues}
      />

      <TransactionList
        transactions={paginatedTransactions}
        loading={loading || accountBalancesLoading}
        totalCount={filteredTransactions.length}
        currentPage={currentPage}
        totalPages={totalPages}
        itemsPerPage={ITEMS_PER_PAGE}
        sortMode={sortMode}
        todayKey={todayKey}
        toolbar={
          <TransactionsFilters
            categories={filterCategories}
            filterTerm={filterTerm}
            selectedCategory={selectedCategory}
            statusFilter={statusFilter}
            typeFilter={typeFilter}
            dateRange={uiDateRange}
            cycleRange={cycleRange}
            cycleStartDay={cycleStartDay}
            fileInputRef={fileInputRef}
            onFilterTermChange={setFilterTerm}
            onCategoryChange={setSelectedCategory}
            onStatusFilterChange={setStatusFilter}
            onTypeFilterChange={setTypeFilter}
            onUseCycle={resetToFinancialCycle}
            onSaveCycle={saveFinancialCycle}
            onDateRangeChange={(range) => {
              setUiDateRange(range);
              setDateRange(range);
            }}
            onImportFileChange={handleImportExcel}
          />
        }
        displayValue={displayValue}
        onOpenDetails={openDetailsModal}
        onSortToggle={handleDateSortToggle}
        onPageChange={setCurrentPage}
      />

      {(isModalOpen || selectedTx || isRedeemModalOpen) && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-[#0b1628]/35 p-0 backdrop-blur-[2px] sm:p-4">
          <div
            className={`my-auto w-full overflow-hidden rounded-t-2xl border border-[#dfe5ee] bg-white shadow-[0_30px_90px_-30px_rgba(11,22,40,.58)] animate-in slide-in-from-bottom-4 sm:rounded-2xl sm:zoom-in-95 ${
              isRedeemModalOpen
                ? "max-w-2xl"
                : "max-w-xl"
            }`}
          >
            <div className="relative border-b border-[#e7ebf1] bg-[#fafbfe] px-4 pb-3 pt-4 sm:px-5">
              <div className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-[#c8d0dc] sm:hidden" />
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  {(isRedeemModalOpen || isEditing || selectedTx) && (
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      {isRedeemModalOpen
                        ? "Investimentos"
                        : isEditing
                          ? "Edição"
                          : "Lançamento"}
                    </p>
                  )}
                  <h3 className={`${isRedeemModalOpen || isEditing || selectedTx ? "mt-1" : ""} truncate text-xl font-bold tracking-tight text-[#0f1f36]`}>
                    {isRedeemModalOpen
                      ? "Resgatar investimento"
                      : isEditing
                        ? "Editar movimentação"
                        : selectedTx
                          ? "Detalhes da movimentação"
                          : "Nova movimentação"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (isRedeemModalOpen) {
                      closeRedeemInvestmentModal();
                    } else {
                      setIsModalOpen(false);
                      setSelectedTx(null);
                      setIsEditing(false);
                    }
                  }}
                  aria-label="Fechar janela"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d9e0ea] bg-white text-[#68758a] transition-colors hover:bg-[#f1f4f9] hover:text-[#0f1f36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3767e8]/25"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-5">
              {isRedeemModalOpen ? (
                <InvestmentRedemptionModalContent
                  investmentOptions={investmentOptions}
                  selectedInvestment={selectedInvestment}
                  redeemAmount={redeemAmount}
                  netInvestments={netInvestments}
                  isRedeeming={isRedeeming}
                  displayValue={displayValue}
                  onRedeemAmountChange={setRedeemAmount}
                  onSelectInvestment={(investment) => {
                    setSelectedInvestmentId(investment.id);
                    setRedeemAmount(String(investment.remainingAmount));
                  }}
                  onCancel={closeRedeemInvestmentModal}
                  onSubmit={handleRedeemInvestment}
                />
              ) : selectedTx && !isEditing ? (
                <TransactionDetailsModalContent
                  transaction={selectedTx}
                  participants={participants}
                  account={
                    selectedTx.accountId
                      ? accountOptions.find(
                          (account) => account.id === selectedTx.accountId,
                        ) || {
                          id: selectedTx.accountId,
                          name: "Conta arquivada",
                          institutionName: "",
                          type: "checking",
                          ownership:
                            selectedTx.fundingSource === "joint"
                              ? "joint"
                              : "mine",
                          ownerUserId: selectedTx.paidByUserId,
                        }
                      : undefined
                  }
                  copiedField={copiedField}
                  canRedeemInvestment={
                    selectedTx.category === "Investimento" &&
                    selectedTx.type === "expense" &&
                    investmentOptions.some(
                      (investment) => investment.id === selectedTx.id,
                    )
                  }
                  displayValue={displayValue}
                  onCopy={handleCopy}
                  onStartEdit={() => {
                    if (selectedTx) prepareTransactionEdit(selectedTx);
                  }}
                  onDelete={handleDeleteWrapper}
                  onDeleteRecurrence={handleDeleteRecurrenceWrapper}
                  onStatusChange={handleStatusWrapper}
                  onRedeemInvestment={openRedeemInvestmentModal}
                />
              ) : (
                <TransactionFormModalContent
                  categories={formCategories}
                  accountOptions={accountOptions}
                  accountOptionsLoading={accountBalancesLoading}
                  formData={formData}
                  participants={participants}
                  isEditing={isEditing}
                  goalFundingGuidance={goalFundingGuidance}
                  hideValues={hideValues}
                  onFormDataChange={setFormData}
                  onCancelEdit={() => setIsEditing(false)}
                  onSubmit={handleSaveWrapper}
                />
              )}
            </div>
          </div>
        </div>
      )}
      {isRecurrencesOpen && (
        <RecurrencesModal
          transactions={recurrenceTransactions}
          loading={loadingRecurrences}
          onClose={() => setIsRecurrencesOpen(false)}
          onEdit={(transaction) => {
            setIsRecurrencesOpen(false);
            setIsModalOpen(true);
            prepareTransactionEdit(transaction);
          }}
          onDelete={async (transaction) => {
            await handleDeleteRecurrenceWrapper(transaction.id);
            await loadRecurrences();
          }}
        />
      )}
    </div>
  );
}

function defaultExpenseAllocation(
  participants: WorkspaceParticipant[],
  currentUserId?: string,
  account?: FinancialAccountOption,
): Partial<TransactionFormData> {
  const userId =
    participants.find((participant) => participant.userId === currentUserId)
      ?.userId ||
    participants.find((participant) => participant.isCurrentUser)?.userId ||
    participants[0]?.userId ||
    currentUserId ||
    "";

  return {
    scope: "individual",
    fundingSource: account?.ownership === "joint" ? "joint" : "participant",
    paidByUserId:
      account?.ownership === "joint"
        ? undefined
        : account?.ownerUserId || userId,
    responsibleUserId: userId,
    beneficiaryUserIds: userId ? [userId] : [],
    splitMethod: "equal",
    shares: [],
  };
}
