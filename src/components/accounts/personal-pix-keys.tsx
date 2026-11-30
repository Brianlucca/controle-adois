"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Copy, KeyRound, Loader2, Plus, ShieldCheck, Trash2, X } from "lucide-react";
import {
  createPersonalPixKey,
  deletePersonalPixKey,
  getPersonalPixKeys,
} from "@/actions/pix-key-actions";
import { BankBrandIcon } from "@/components/accounts/bank-brand-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAppFeedback } from "@/components/ui/app-feedback-provider";
import { useWorkspace } from "@/contexts/workspace-context";
import type { FinancialAccount } from "@/lib/finance/account-types";
import {
  PIX_KEY_TYPE_LABELS,
  type PersonalPixKey,
  type PixKeyType,
} from "@/lib/finance/pix-keys";

type PersonalPixKeysProps = {
  accounts: FinancialAccount[];
};

const EMPTY_FORM = {
  label: "",
  keyValue: "",
  keyType: "phone" as PixKeyType,
  accountId: "",
};

export function PersonalPixKeys({ accounts }: PersonalPixKeysProps) {
  const { confirm } = useAppFeedback();
  const { activeWorkspace } = useWorkspace();
  const [keys, setKeys] = useState<PersonalPixKey[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [copiedId, setCopiedId] = useState("");
  const [error, setError] = useState("");

  const availableAccounts = useMemo(
    () => accounts.filter((account) => !account.archivedAt && account.ownership !== "partner"),
    [accounts],
  );

  const loadKeys = useCallback(async () => {
    setLoading(true);
    setError("");
    const result = await getPersonalPixKeys();
    if (result.success) setKeys(result.keys);
    else setError(result.error === "unauthenticated" ? "" : result.error);
    setLoading(false);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadKeys(), 0);
    return () => window.clearTimeout(timer);
  }, [activeWorkspace?.id, loadKeys]);

  function openForm() {
    setForm({ ...EMPTY_FORM, accountId: availableAccounts[0]?.id || "" });
    setError("");
    setShowForm(true);
  }

  async function saveKey(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    const result = await createPersonalPixKey(form);
    setSaving(false);
    if (!result.success) {
      setError(result.error || "Não foi possível salvar a chave Pix.");
      return;
    }
    setShowForm(false);
    setForm(EMPTY_FORM);
    await loadKeys();
  }

  async function deleteKey(key: PersonalPixKey) {
    const confirmed = await confirm({
      title: "Excluir chave Pix?",
      description: `A chave “${key.label}” deixará de aparecer nas opções de recebimento.`,
      confirmLabel: "Excluir chave",
      tone: "danger",
    });
    if (!confirmed) return;
    setDeletingId(key.id);
    setError("");
    const result = await deletePersonalPixKey(key.id);
    setDeletingId("");
    if (!result.success) {
      setError(result.error || "Não foi possível excluir a chave Pix.");
      return;
    }
    setKeys((current) => current.filter((item) => item.id !== key.id));
  }

  async function copyKey(key: PersonalPixKey) {
    await copyText(key.keyValue);
    setCopiedId(key.id);
    window.setTimeout(() => setCopiedId(""), 1800);
  }

  return (
    <section className="app-card overflow-hidden">
      <div className="app-card-header flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#eaf0ff] text-[#2f66e8]">
            <KeyRound size={19} />
          </span>
          <div>
            <h2>Minhas chaves Pix</h2>
            <p>Organize suas próprias chaves e saiba em qual conta cada uma está cadastrada.</p>
          </div>
        </div>
        <Button
          type="button"
          onClick={showForm ? () => setShowForm(false) : openForm}
          disabled={!availableAccounts.length}
          variant={showForm ? "outline" : "default"}
          className={showForm ? "h-10" : "h-10 bg-[#3767e8] text-white hover:bg-[#2854cf]"}
        >
          {showForm ? <X size={16} className="mr-2" /> : <Plus size={16} className="mr-2" />}
          {showForm ? "Cancelar" : "Cadastrar chave"}
        </Button>
      </div>

      <div className="flex items-start gap-3 border-b border-[#dce7fa] bg-[#f5f8ff] px-5 py-3 text-sm leading-6 text-[#526783]">
        <ShieldCheck size={18} className="mt-0.5 shrink-0 text-[#3767e8]" />
        <p>
          Estas chaves são pessoais e aparecem somente para você neste espaço. Não há geração de QR Code, cobrança ou pagamento.
        </p>
      </div>

      {showForm && (
        <form onSubmit={saveKey} className="border-b border-[#e6eaf0] bg-[#fbfcfe] p-5">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1fr_180px_1.2fr_1fr]">
            <label className="space-y-1.5">
              <span className="text-sm font-bold text-[#65738a]">Nome da chave</span>
              <Input
                autoFocus
                value={form.label}
                maxLength={60}
                onChange={(event) => setForm((current) => ({ ...current, label: event.target.value }))}
                placeholder="Ex.: Chave principal"
                className="h-11 bg-white"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-bold text-[#65738a]">Tipo</span>
              <select
                value={form.keyType}
                onChange={(event) => setForm((current) => ({ ...current, keyType: event.target.value as PixKeyType, keyValue: "" }))}
                className="h-11 w-full rounded-xl border border-[#d7deea] bg-white px-3 text-sm font-semibold text-[#102540] outline-none focus:border-[#2f66e8]"
              >
                {Object.entries(PIX_KEY_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-bold text-[#65738a]">Chave Pix</span>
              <Input
                value={form.keyValue}
                maxLength={77}
                onChange={(event) => setForm((current) => ({ ...current, keyValue: event.target.value }))}
                placeholder={form.keyType === "phone" ? "(71) 99999-9999" : form.keyType === "email" ? "voce@exemplo.com" : "Digite sua chave"}
                className="h-11 bg-white font-mono"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-bold text-[#65738a]">Conta vinculada</span>
              <select
                value={form.accountId}
                onChange={(event) => setForm((current) => ({ ...current, accountId: event.target.value }))}
                className="h-11 w-full rounded-xl border border-[#d7deea] bg-white px-3 text-sm font-semibold text-[#102540] outline-none focus:border-[#2f66e8]"
              >
                {availableAccounts.map((account) => (
                  <option key={account.id} value={account.id}>{account.name} · {account.institutionName}</option>
                ))}
              </select>
            </label>
          </div>
          {error && <p role="alert" className="mt-3 rounded-xl bg-[#fff0ef] px-3 py-2 text-sm text-[#b84e45]">{error}</p>}
          <div className="mt-4 flex justify-end">
            <Button type="submit" disabled={saving} className="h-11 bg-[#3767e8] text-white hover:bg-[#2854cf]">
              {saving ? <Loader2 size={16} className="mr-2 animate-spin" /> : <KeyRound size={16} className="mr-2" />}
              Salvar chave Pix
            </Button>
          </div>
        </form>
      )}

      {!showForm && error && <p role="alert" className="m-5 rounded-xl bg-[#fff0ef] px-3 py-2 text-sm text-[#b84e45]">{error}</p>}

      <div className="p-5">
        {loading ? (
          <div className="grid min-h-28 place-items-center text-[#748096]"><Loader2 className="animate-spin" /></div>
        ) : keys.length ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {keys.map((key) => {
              const account = accounts.find((item) => item.id === key.accountId);
              return (
                <article key={key.id} className="rounded-2xl border border-[#dfe5ee] bg-white p-4">
                  <div className="flex items-start gap-3">
                    <BankBrandIcon institutionName={account?.institutionName} type={account?.type} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-sm font-extrabold text-[#102540]">{key.label}</h3>
                        <span className="rounded-full bg-[#f0f4fb] px-2 py-0.5 text-xs font-bold text-[#65738a]">{PIX_KEY_TYPE_LABELS[key.keyType]}</span>
                      </div>
                      <p className="mt-1 truncate text-xs text-[#748096]">
                        {account ? `${account.name} · ${account.institutionName}` : "Conta não encontrada"}
                        {account?.archivedAt ? " · Arquivada" : ""}
                      </p>
                    </div>
                  </div>
                  <p className="mt-4 break-all rounded-xl bg-[#f7f9fc] px-3 py-2.5 font-mono text-sm font-semibold text-[#263a55]">{key.keyValue}</p>
                  <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
                    <Button type="button" variant="outline" onClick={() => void copyKey(key)} className="h-10">
                      {copiedId === key.id ? <Check size={16} className="mr-2 text-[#168267]" /> : <Copy size={16} className="mr-2" />}
                      {copiedId === key.id ? "Copiada" : "Copiar chave"}
                    </Button>
                    <button
                      type="button"
                      aria-label={`Excluir ${key.label}`}
                      title="Excluir chave"
                      disabled={deletingId === key.id}
                      onClick={() => void deleteKey(key)}
                      className="grid h-10 w-10 place-items-center rounded-xl border border-[#f0d3cf] text-[#b84e45] transition hover:bg-[#fff0ef] disabled:opacity-50"
                    >
                      {deletingId === key.id ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="py-9 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#eef3ff] text-[#3767e8]"><KeyRound size={22} /></span>
            <h3 className="mt-3 text-base font-extrabold text-[#102540]">Nenhuma chave cadastrada</h3>
            <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-[#748096]">
              Cadastre somente suas próprias chaves para lembrar em qual banco e conta cada uma está vinculada.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

async function copyText(text: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textArea = document.createElement("textarea");
  textArea.value = text;
  document.body.appendChild(textArea);
  textArea.select();
  document.execCommand("copy");
  textArea.remove();
}
