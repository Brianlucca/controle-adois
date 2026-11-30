"use client";

import { useState } from "react";
import Link from "next/link";
import { useFinance } from "@/hooks/use-finance";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAppFeedback } from "@/components/ui/app-feedback-provider";
import { formatCurrency } from "@/lib/utils";
import {
  Receipt,
  AlertCircle,
  CheckCircle2,
  Copy,
  CalendarClock,
  AlertTriangle,
  Barcode,
  Plus,
} from "lucide-react";

export default function PaymentsPage() {
  const { confirm } = useAppFeedback();
  const { snapshotTransactions, updateTransactionStatus, loading } =
    useFinance();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);

  const bills = snapshotTransactions
    .filter((t) => {
      const isExpense = t.type === "expense";
      const isPending = t.status === "pending";
      const hasBarCode = t.barCode && t.barCode.trim().length > 5;

      return isExpense && isPending && hasBarCode;
    })
    .sort(
      (a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime(),
    );

  const totalToPay = bills.reduce((acc, curr) => acc + Number(curr.amount), 0);

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      const textArea = document.createElement("textarea");
      textArea.value = text;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand("copy");
      document.body.removeChild(textArea);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const handlePay = async (id: string) => {
    if (payingId) return;
    const confirmed = await confirm({
      title: "Pagamento concluído no banco?",
      description:
        "Confirme somente depois de pagar o Pix ou boleto no aplicativo do banco. O Controle A Dois apenas atualizará o status da movimentação.",
      confirmLabel: "Sim, já paguei",
      tone: "primary",
    });
    if (!confirmed) return;

    setPayingId(id);
    await updateTransactionStatus(id, "paid");
    setPayingId(null);
  };

  const getUrgency = (dateStr: string) => {
    const today = new Date().toISOString().split("T")[0];
    if (dateStr < today)
      return {
        color: "border-[#ffd1cc] bg-[#fff1ef] text-[#c94f44]",
        label: "Atrasado",
        icon: <AlertCircle size={14} />,
      };
    if (dateStr === today)
      return {
        color: "border-[#f1d9a5] bg-[#fff8e8] text-[#9a6710]",
        label: "Vence Hoje",
        icon: <AlertTriangle size={14} />,
      };
    return {
      color: "border-[#bfe8d9] bg-[#edf9f5] text-[#168267]",
      label: "No Prazo",
      icon: <CalendarClock size={14} />,
    };
  };

  if (loading)
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-3 animate-pulse">
          <Receipt size={40} className="text-[#8b8e96]" />
          <p className="text-[#71747d]">Carregando todas as contas...</p>
        </div>
      </div>
    );

  return (
    <div className="space-y-5 pb-12 animate-in fade-in duration-500">
      <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="app-kicker">Contas a pagar</p>
          <h2 className="app-title mt-1">Pagamentos pendentes</h2>
          <p className="mt-1 text-sm text-[#71747d]">
            Boletos pendentes organizados para pagamento e confirmação.
          </p>
        </div>
        <div className="w-full rounded-2xl border border-[#dedbe9] bg-[#f1f5ff] p-4 text-left md:w-auto md:min-w-[200px] md:text-right">
          <p className="mb-1 text-xs font-bold uppercase tracking-widest text-[#65738a]">
            Total a Pagar
          </p>
          <p className="text-2xl font-bold tracking-tight text-[#27282e]">
            {formatCurrency(totalToPay)}
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {bills.length === 0 ? (
          <section className="app-card overflow-hidden">
            <div className="grid lg:grid-cols-[1.15fr_.85fr]">
              <div className="flex flex-col justify-center p-7 sm:p-10">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#e9f8f2] text-[#168267]">
                  <CheckCircle2 size={25} />
                </div>
                <p className="app-kicker mt-6">Nenhuma pendência</p>
                <h3 className="mt-1 text-2xl font-bold tracking-[-.03em] text-[#132743]">
                  Tudo em dia por aqui
                </h3>
                <p className="mt-3 max-w-xl text-base leading-7 text-[#5f6d80]">
                  Quando uma saída pendente tiver código de barras, ela aparecerá
                  aqui pronta para copiar e marcar como paga.
                </p>
              </div>
              <div className="border-t border-[#e2e7ef] bg-[#f4f7fc] p-7 sm:p-10 lg:border-l lg:border-t-0">
                <h4 className="font-bold text-[#132743]">
                  Quer pagar por esta tela?
                </h4>
                <ol className="mt-4 space-y-3 text-sm leading-6 text-[#5f6d80]">
                  <li className="flex gap-3">
                    <span className="font-bold text-[#3767e8]">1.</span>
                    Crie uma saída com status “A pagar”.
                  </li>
                  <li className="flex gap-3">
                    <span className="font-bold text-[#3767e8]">2.</span>
                    Abra “Mais opções” e informe o código de barras.
                  </li>
                </ol>
                <Link
                  href="/dashboard/transactions?new=1"
                  className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#3767e8] px-4 text-sm font-bold text-white shadow-[0_12px_28px_-16px_rgba(55,103,232,.7)] transition hover:bg-[#2854cf]"
                >
                  <Plus size={17} />
                  Adicionar conta a pagar
                </Link>
              </div>
            </div>
          </section>
        ) : (
          bills.map((bill) => {
            const status = getUrgency(bill.dueDate);
            const dateObj = new Date(bill.dueDate + "T12:00:00");
            const isPaying = payingId === bill.id;

            return (
              <Card
                key={bill.id}
                className={`invoice-card group relative overflow-hidden border-[#e3e1e4] bg-white shadow-[0_16px_35px_-28px_rgba(31,29,43,0.45)] transition-all hover:border-[#cbc7df] hover:shadow-[0_20px_42px_-28px_rgba(31,29,43,0.5)] ${
                  isPaying ? "invoice-card-paying" : ""
                }`}
              >
                {isPaying && (
                  <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
                    <div className="invoice-paid-stamp">
                      <CheckCircle2 size={18} />
                      Pago
                    </div>
                  </div>
                )}

                <CardContent className="p-0">
                  <div className="grid lg:grid-cols-[148px_minmax(0,1fr)_224px]">
                    <div className="invoice-slip-section relative flex items-center justify-between gap-3 border-b border-dashed border-[#d9d7dc] bg-[#faf9fb] p-4 lg:flex-col lg:items-center lg:justify-center lg:border-b-0 lg:border-r lg:border-dashed">
                      {isPaying && <div className="invoice-cut-seam" />}
                      <div className="absolute -right-3 top-6 hidden h-6 w-6 rounded-full border border-[#e3e1e4] bg-[#f7f6f3] lg:block" />
                      <div className="absolute -right-3 bottom-6 hidden h-6 w-6 rounded-full border border-[#e3e1e4] bg-[#f7f6f3] lg:block" />

                      <div className="text-left lg:text-center">
                        <p className="text-xs font-bold uppercase tracking-widest text-[#858790]">
                          Vence
                        </p>
                        <p className="mt-1 text-3xl font-black leading-none text-[#27282e]">
                          {dateObj.getDate()}
                        </p>
                        <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-[#8a8c94]">
                          {dateObj
                            .toLocaleDateString("pt-BR", { month: "short" })
                            .replace(".", "")}
                          /{dateObj.getFullYear()}
                        </p>
                      </div>

                      <div
                        className={`flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-bold ${status.color}`}
                      >
                        {status.icon} {status.label}
                      </div>
                    </div>

                    <div className="invoice-body-section min-w-0 p-4 sm:p-5">
                      <div className="min-w-0">
                        <div className="mb-1.5 flex flex-wrap items-center gap-2">
                          <span className="rounded-md border border-[#d7e2ff] bg-[#f1f5ff] px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-[#3767e8]">
                            Documento
                          </span>
                          <span className="rounded-md border border-[#e3e1e4] bg-[#f7f6f8] px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-[#65738a]">
                            Pendente
                          </span>
                        </div>
                        <h3 className="truncate text-lg font-bold text-[#27282e]">
                          {bill.description}
                        </h3>
                        <p className="text-sm font-medium text-[#71747d]">
                          {bill.category}
                        </p>
                      </div>

                      <div className="mt-4 space-y-2.5">
                        {bill.barCode && bill.barCode.trim().length > 5 && (
                          <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 sm:grid-cols-[auto_minmax(0,1fr)_108px]">
                            <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-[#e3e1e4] bg-[#f7f6f8]">
                              <Barcode size={17} className="text-[#71747d]" />
                            </div>
                            <div className="min-w-0 rounded-lg border border-[#e3e1e4] bg-white px-3 py-2">
                              <p className="text-xs font-bold uppercase tracking-wider text-[#858790]">
                                Linha digitável
                              </p>
                              <p className="block w-full truncate font-mono text-sm leading-5 tracking-wide text-[#292a30]">
                                {bill.barCode}
                              </p>
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              className="col-span-2 h-12 rounded-lg border-[#dedce1] bg-white px-3 text-[#292a30] hover:border-[#c7c3d9] hover:bg-[#f8f7fa] sm:col-span-1"
                              onClick={() =>
                                handleCopy(bill.barCode!, bill.id + "bar")
                              }
                              disabled={isPaying}
                            >
                              {copiedId === bill.id + "bar" ? (
                                <CheckCircle2
                                  size={16}
                                  className="text-[#168267]"
                                />
                              ) : (
                                <Copy size={16} />
                              )}
                              <span className="ml-2 text-xs">
                                {copiedId === bill.id + "bar"
                                  ? "Copiado"
                                  : "Copiar"}
                              </span>
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="invoice-body-section flex flex-col justify-between gap-4 border-t border-dashed border-[#d9d7dc] bg-[#faf9fb] p-4 lg:border-l lg:border-t-0 lg:p-5">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-widest text-[#858790]">
                          Valor
                        </p>
                        <p className="mt-2 font-mono text-2xl font-black text-[#27282e]">
                          {formatCurrency(Number(bill.amount))}
                        </p>
                      </div>

                      <Button
                        className="h-12 w-full rounded-lg bg-[#168267] px-4 font-bold text-[#fff] shadow-[0_8px_18px_-10px_rgba(22,130,103,0.7)] hover:bg-[#116e57]"
                        onClick={() => handlePay(bill.id)}
                        disabled={Boolean(payingId)}
                      >
                        <CheckCircle2 size={16} className="mr-2" />
                        {isPaying ? "Confirmando" : "Já paguei no banco"}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
