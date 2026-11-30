"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  Check,
  ChevronDown,
  CreditCard,
  Gauge,
  Home,
  Landmark,
  LogOut,
  Menu,
  PieChart,
  Plus,
  Scale,
  Settings,
  Target,
  UsersRound,
  WalletCards,
  X,
} from "lucide-react";
import { logout } from "@/actions/auth-actions";
import { ControleADoisLogo } from "@/components/controle-adois-logo";
import { useWorkspace } from "@/contexts/workspace-context";
import { cn } from "@/lib/utils";

const primaryNavigation = [
  { href: "/dashboard", label: "Visão geral", icon: Home, exact: true },
  { href: "/dashboard/transactions", label: "Movimentações", icon: WalletCards },
  { href: "/dashboard/settlement", label: "Acerto do ciclo", icon: Scale },
  { href: "/dashboard/accounts", label: "Contas", icon: Landmark },
  { href: "/dashboard/budgets", label: "Orçamento", icon: Gauge },
  { href: "/dashboard/goals", label: "Metas", icon: Target },
  { href: "/dashboard/payments", label: "Contas a pagar", icon: CreditCard },
  { href: "/dashboard/calendar", label: "Agenda financeira", icon: CalendarDays },
  { href: "/dashboard/reports", label: "Relatórios", icon: PieChart },
];

const accountNavigation = [
  { href: "/dashboard/workspace", label: "Nosso espaço", icon: UsersRound },
  { href: "/dashboard/settings", label: "Configurações", icon: Settings },
];

const moreNavigation = [
  ...primaryNavigation.filter(
    (item) =>
      !["/dashboard", "/dashboard/transactions", "/dashboard/accounts"].includes(
        item.href,
      ),
  ),
  ...accountNavigation,
];

export function DashboardNavigation({
  userInitials,
  userName,
  userEmail,
}: {
  userInitials: string;
  userName: string;
  userEmail: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { workspaces, activeWorkspace, setActiveWorkspace } = useWorkspace();
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  async function selectWorkspace(id: string) {
    const workspace = workspaces.find((item) => item.id === id);
    setWorkspaceOpen(false);
    if (!workspace || workspace.id === activeWorkspace?.id) return;
    await setActiveWorkspace(workspace);
    router.refresh();
  }

  function isActive(href: string, exact?: boolean) {
    return exact ? pathname === href : pathname.startsWith(href);
  }

  return (
    <>
      <aside className="relative z-30 hidden h-full w-[264px] shrink-0 flex-col border-r border-[#dfe5ee] bg-white lg:flex">
        <div className="flex h-[76px] shrink-0 items-center border-b border-[#edf0f5] px-5">
          <Link href="/dashboard" aria-label="Ir para a visão geral">
            <ControleADoisLogo />
          </Link>
        </div>

        <div className="relative px-3 pt-4">
          <button
            type="button"
            aria-expanded={workspaceOpen}
            onClick={() => {
              setWorkspaceOpen((current) => !current);
              setProfileOpen(false);
            }}
            className="flex w-full items-center gap-3 rounded-2xl border border-[#e2e7ef] bg-[#f8fafd] p-3 text-left transition hover:border-[#cbd6e5] hover:bg-white"
          >
            <WorkspaceAvatar name={activeWorkspace?.name} />
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-bold uppercase tracking-[.1em] text-[#7b8799]">
                Nosso espaço
              </span>
              <span className="mt-0.5 block truncate text-sm font-extrabold text-[#102540]">
                {activeWorkspace?.name || "Carregando…"}
              </span>
            </span>
            <ChevronDown
              size={16}
              className={cn("text-[#7b8799] transition", workspaceOpen && "rotate-180")}
            />
          </button>
          {workspaceOpen && (
            <div className="absolute left-3 right-3 top-[calc(100%+8px)] z-50">
              <WorkspaceMenu
                workspaces={workspaces}
                activeWorkspaceId={activeWorkspace?.id}
                onSelect={selectWorkspace}
                onClose={() => setWorkspaceOpen(false)}
              />
            </div>
          )}
        </div>

        <nav aria-label="Navegação principal" className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-3 py-5">
          <p className="px-3 text-[11px] font-bold uppercase tracking-[.14em] text-[#98a2b1]">
            Finanças
          </p>
          <div className="mt-2 space-y-1">
            {primaryNavigation.map((item) => (
              <DesktopNavLink
                key={item.href}
                item={item}
                active={isActive(item.href, item.exact)}
              />
            ))}
          </div>
          <p className="mt-6 px-3 text-[11px] font-bold uppercase tracking-[.14em] text-[#98a2b1]">
            Conta
          </p>
          <div className="mt-2 space-y-1">
            {accountNavigation.map((item) => (
              <DesktopNavLink
                key={item.href}
                item={item}
                active={isActive(item.href)}
              />
            ))}
          </div>
        </nav>

        <div className="border-t border-[#edf0f5] p-3">
          <Link
            href="/dashboard/transactions?new=1"
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2f66e8] px-4 text-sm font-bold text-white shadow-[0_12px_26px_-15px_rgba(47,102,232,.85)] transition hover:bg-[#2456cb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f66e8]/30"
          >
            <Plus size={18} />
            Adicionar movimentação
          </Link>

          <div className="relative mt-3">
            <button
              type="button"
              aria-label="Abrir menu da conta"
              aria-expanded={profileOpen}
              onClick={() => {
                setProfileOpen((current) => !current);
                setWorkspaceOpen(false);
              }}
              className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-[#f4f7fb]"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#102540] text-xs font-extrabold text-[#ffffff]">
                {userInitials}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-[#102540]">
                  {userName || "Sua conta"}
                </span>
                <span className="block truncate text-xs text-[#748096]">{userEmail}</span>
              </span>
              <ChevronDown size={15} className="text-[#7b8799]" />
            </button>
            {profileOpen && (
              <div className="absolute bottom-full left-0 z-50 mb-2 w-full rounded-2xl border border-[#dfe5ee] bg-white p-2 shadow-[0_24px_70px_-28px_rgba(15,31,54,.48)]">
                <Link
                  href="/dashboard/settings"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#526176] hover:bg-[#f4f7fb]"
                >
                  <Settings size={16} /> Configurações
                </Link>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#bd4f43] hover:bg-[#fff1ef]"
                >
                  <LogOut size={16} /> Sair
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      <header className="relative z-40 flex h-16 shrink-0 items-center border-b border-[#dfe5ee] bg-white px-4 lg:hidden">
        <Link href="/dashboard" aria-label="Ir para a visão geral">
          <ControleADoisLogo className="[&>span:last-child]:hidden sm:[&>span:last-child]:inline" />
        </Link>
        <button
          type="button"
          aria-expanded={workspaceOpen}
          onClick={() => setWorkspaceOpen((current) => !current)}
          className="ml-auto flex min-w-0 items-center gap-2 rounded-xl bg-[#f4f7fb] px-2.5 py-2"
        >
          <span className="max-w-[130px] truncate text-xs font-bold text-[#102540] sm:max-w-[210px]">
            {activeWorkspace?.name || "Nosso espaço"}
          </span>
          <ChevronDown size={15} className={cn("text-[#748096] transition", workspaceOpen && "rotate-180")} />
        </button>
        {workspaceOpen && (
          <div className="absolute right-4 top-[calc(100%+8px)] w-[min(88vw,300px)]">
            <WorkspaceMenu
              workspaces={workspaces}
              activeWorkspaceId={activeWorkspace?.id}
              onSelect={selectWorkspace}
              onClose={() => setWorkspaceOpen(false)}
            />
          </div>
        )}
      </header>

      <nav
        aria-label="Navegação móvel"
        className="fixed inset-x-0 bottom-0 z-50 grid h-[72px] grid-cols-5 border-t border-[#dfe5ee] bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_35px_-24px_rgba(15,31,54,.45)] backdrop-blur-xl lg:hidden"
      >
        <MobileLink href="/dashboard" label="Início" icon={Home} active={pathname === "/dashboard"} />
        <MobileLink
          href="/dashboard/transactions"
          label="Movimentos"
          icon={WalletCards}
          active={pathname.startsWith("/dashboard/transactions")}
        />
        <Link
          href="/dashboard/transactions?new=1"
          aria-label="Adicionar movimentação"
          className="relative flex flex-col items-center justify-end pb-2 text-xs font-bold text-[#2f66e8]"
        >
          <span className="absolute -top-4 grid h-12 w-12 place-items-center rounded-2xl bg-[#2f66e8] text-white shadow-[0_14px_28px_-12px_rgba(47,102,232,.85)] ring-4 ring-white">
            <Plus size={22} />
          </span>
          Adicionar
        </Link>
        <MobileLink
          href="/dashboard/accounts"
          label="Contas"
          icon={Landmark}
          active={pathname.startsWith("/dashboard/accounts")}
        />
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className={cn(
            "flex flex-col items-center justify-center gap-1 text-xs font-semibold",
            moreOpen || moreNavigation.some((item) => pathname.startsWith(item.href))
              ? "text-[#2f66e8]"
              : "text-[#718096]",
          )}
        >
          <Menu size={20} /> Mais
        </button>
      </nav>

      {moreOpen && (
        <div className="fixed inset-0 z-[70] flex items-end bg-[#0b1628]/40 backdrop-blur-[2px] lg:hidden">
          <button
            type="button"
            aria-label="Fechar mais opções"
            className="absolute inset-0"
            onClick={() => setMoreOpen(false)}
          />
          <section className="relative z-10 w-full rounded-t-[28px] bg-white px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 shadow-2xl">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[#cbd3df]" />
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-[#102540]">Mais opções</h2>
                <p className="text-sm text-[#718096]">Planejamento e configurações</p>
              </div>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => setMoreOpen(false)}
                className="grid h-10 w-10 place-items-center rounded-xl bg-[#f1f4f8] text-[#5f6d80]"
              >
                <X size={18} />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {moreNavigation.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  className={cn(
                    "flex min-h-16 items-center gap-3 rounded-2xl border border-[#e2e7ef] p-3 text-sm font-semibold text-[#526176]",
                    pathname.startsWith(item.href) && "border-[#b9c9f8] bg-[#eef3ff] text-[#2854cf]",
                  )}
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#f1f4f8] text-[#2f66e8]">
                    <item.icon size={18} />
                  </span>
                  {item.label}
                </Link>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-[#bd4f43] hover:bg-[#fff1ef]"
            >
              <LogOut size={17} /> Sair
            </button>
          </section>
        </div>
      )}
    </>
  );
}

function DesktopNavLink({
  item,
  active,
}: {
  item: (typeof primaryNavigation)[number];
  active: boolean;
}) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition",
        active
          ? "bg-[#eaf0ff] text-[#2456cb]"
          : "text-[#5f6d80] hover:bg-[#f4f7fb] hover:text-[#102540]",
      )}
    >
      <item.icon size={18} strokeWidth={active ? 2.3 : 1.9} />
      {item.label}
      {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#2f66e8]" />}
    </Link>
  );
}

function WorkspaceAvatar({ name }: { name?: string }) {
  return (
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#eaf0ff] text-xs font-black text-[#2456cb]">
      {name?.slice(0, 2).toUpperCase() || "••"}
    </span>
  );
}

function WorkspaceMenu({
  workspaces,
  activeWorkspaceId,
  onSelect,
  onClose,
}: {
  workspaces: Array<{ id: string; name: string }>;
  activeWorkspaceId?: string;
  onSelect: (id: string) => Promise<void>;
  onClose: () => void;
}) {
  return (
    <div className="z-50 w-full rounded-2xl border border-[#dfe5ee] bg-white p-2 shadow-[0_24px_70px_-28px_rgba(15,31,54,.48)]">
      <p className="px-3 pb-2 pt-1 text-[11px] font-bold uppercase tracking-[.1em] text-[#8792a4]">
        Trocar espaço
      </p>
      {workspaces.map((workspace) => (
        <button
          key={workspace.id}
          type="button"
          onClick={() => void onSelect(workspace.id)}
          className={cn(
            "flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition hover:bg-[#f4f7fb]",
            workspace.id === activeWorkspaceId && "bg-[#eef3ff] text-[#2854cf]",
          )}
        >
          <span className="truncate">{workspace.name}</span>
          {workspace.id === activeWorkspaceId && <Check size={15} />}
        </button>
      ))}
      <div className="my-1 border-t border-[#edf0f5]" />
      <Link
        href="/dashboard/workspace"
        onClick={onClose}
        className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#5f6d80] hover:bg-[#f4f7fb]"
      >
        <UsersRound size={16} /> Gerenciar nosso espaço
      </Link>
    </div>
  );
}

function MobileLink({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: typeof Home;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex flex-col items-center justify-center gap-1 text-xs font-semibold",
        active ? "text-[#2f66e8]" : "text-[#718096]",
      )}
    >
      <Icon size={20} /> {label}
    </Link>
  );
}
