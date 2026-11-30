"use client";

import { useEffect, useState } from "react";
import { FirebaseError } from "firebase/app";
import { deleteUser, sendPasswordResetEmail, updateProfile } from "firebase/auth";
import { Bell, Eye, EyeOff, Loader2, Lock, Save, ShieldAlert, Trash2, User } from "lucide-react";
import { logout } from "@/actions/auth-actions";
import { deleteFullAccountData } from "@/actions/user-actions";
import { FinancialCategorySettings } from "@/components/settings/financial-category-settings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAppFeedback } from "@/components/ui/app-feedback-provider";
import { useAuth } from "@/contexts/auth-context";
import { usePreferences } from "@/contexts/preferences-context";
import { auth } from "@/lib/firebase-client";

type SwitchProps = {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onCheckedChange: (value: boolean) => void;
};

function Switch({ checked, disabled = false, label, onCheckedChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full p-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7ba0ff] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? "bg-[#2f66e8]" : "bg-[#c8d1de]"
      }`}
    >
      <span
        className={`block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

export default function SettingsPage() {
  const { confirm, notify } = useAppFeedback();
  const { user, loading: authLoading } = useAuth();
  const {
    hideValues,
    toggleHideValues,
    notifications,
    notificationPermission,
    toggleNotifications,
  } = usePreferences();

  const [loadingProfile, setLoadingProfile] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [displayName, setDisplayName] = useState("");

  useEffect(() => {
    if (user) setDisplayName(user.displayName || "");
  }, [user]);

  const handleUpdateProfile = async () => {
    if (!auth.currentUser) return;
    setLoadingProfile(true);
    try {
      await updateProfile(auth.currentUser, { displayName });
      notify({ title: "Perfil atualizado", tone: "success" });
    } catch {
      notify({
        title: "Não foi possível atualizar o perfil",
        description: "Confira os dados e tente novamente.",
        tone: "error",
      });
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleResetPassword = async () => {
    if (!user?.email) return;
    try {
      await sendPasswordResetEmail(auth, user.email);
      notify({
        title: "E-mail de redefinição enviado",
        description: "Confira sua caixa de entrada para criar uma nova senha.",
        tone: "success",
      });
    } catch {
      notify({
        title: "Não foi possível enviar o e-mail",
        description: "Aguarde um instante e tente novamente.",
        tone: "error",
      });
    }
  };

  const handleDeleteAccount = async () => {
    const confirmed = await confirm({
      title: "Excluir sua conta permanentemente?",
      description:
        "Seu acesso e os dados pessoais associados serão apagados. Esta ação não poderá ser desfeita.",
      confirmLabel: "Excluir minha conta",
      tone: "danger",
      verification: {
        expected: "EXCLUIR",
        label: "Digite EXCLUIR para confirmar",
        placeholder: "EXCLUIR",
      },
    });
    if (!confirmed || !auth.currentUser) return;

    setDeletingAccount(true);
    try {
      const result = await deleteFullAccountData(auth.currentUser.uid);
      if (!result.success) throw new Error(result.error);
      await deleteUser(auth.currentUser);
      await logout();
    } catch (error) {
      const firebaseError = error instanceof FirebaseError ? error : null;
      if (firebaseError?.code === "auth/requires-recent-login") {
        notify({
          title: "Confirme sua identidade novamente",
          description: "Entre na conta outra vez para concluir a exclusão.",
          tone: "warning",
        });
        await logout();
      } else {
        notify({
          title: "Não foi possível excluir a conta",
          description: "Seus dados foram mantidos. Tente novamente.",
          tone: "error",
        });
      }
    } finally {
      setDeletingAccount(false);
    }
  };

  if (authLoading) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Loader2 className="animate-spin text-[#2f66e8]" aria-label="Carregando configurações" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl animate-in space-y-5 pb-24 duration-500 fade-in">
      <div>
        <p className="app-kicker">Sua conta</p>
        <h1 className="app-title mt-1">Configurações</h1>
        <p className="mt-2 text-sm text-[#65738a]">
          Gerencie seus dados, preferências e categorias financeiras.
        </p>
      </div>

      <Card className="border-[#dfe5ee] bg-white shadow-[0_10px_26px_rgba(16,37,64,0.035)]">
        <CardHeader className="border-b border-[#edf0f5] pb-4">
          <CardTitle className="flex items-center gap-2 text-lg text-[#102540]">
            <User className="text-[#2f66e8]" size={20} />
            Dados do perfil
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 pt-5">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="profile-display-name" className="text-sm font-bold text-[#46566d]">
                Nome de exibição
              </label>
              <Input
                id="profile-display-name"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                className="h-11 border-[#d8e0eb] bg-white text-[#102540]"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="profile-email" className="text-sm font-bold text-[#46566d]">
                E-mail de acesso
              </label>
              <Input
                id="profile-email"
                value={user?.email || ""}
                disabled
                className="h-11 cursor-not-allowed border-[#e1e6ed] bg-[#f3f5f8] text-[#748096]"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <Button
              onClick={handleUpdateProfile}
              disabled={loadingProfile}
              className="h-11 w-full rounded-xl bg-[#2f66e8] px-6 font-bold text-white hover:bg-[#2456cb] sm:w-auto"
            >
              {loadingProfile ? <Loader2 size={17} className="mr-2 animate-spin" /> : <Save size={17} className="mr-2" />}
              {loadingProfile ? "Salvando..." : "Salvar alterações"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <FinancialCategorySettings />

      <Card className="border-[#dfe5ee] bg-white shadow-[0_10px_26px_rgba(16,37,64,0.035)]">
        <CardHeader className="border-b border-[#edf0f5] pb-4">
          <CardTitle className="text-base text-[#102540]">Preferências do aplicativo</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-[#edf0f5] p-0">
          <div className="flex items-center justify-between gap-4 p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#edf3ff] text-[#2f66e8]">
                {hideValues ? <EyeOff size={20} /> : <Eye size={20} />}
              </span>
              <div>
                <p className="font-extrabold text-[#102540]">Ocultar valores</p>
                <p className="mt-0.5 text-sm text-[#65738a]">Esconde os saldos sensíveis nas telas financeiras.</p>
              </div>
            </div>
            <Switch
              label="Ocultar valores financeiros"
              checked={hideValues}
              onCheckedChange={toggleHideValues}
            />
          </div>

          <div className="flex items-center justify-between gap-4 p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#fff6e8] text-[#c57b18]">
                <Bell size={20} />
              </span>
              <div>
                <p className="font-extrabold text-[#102540]">Notificações</p>
                <p className="mt-0.5 max-w-xl text-sm leading-5 text-[#65738a]">
                  {notificationPermission === "denied"
                    ? "As notificações estão bloqueadas pelo navegador. Libere-as nas permissões do site."
                    : notificationPermission === "unsupported"
                      ? "Este navegador não oferece suporte a notificações."
                      : "Receba alertas de vencimentos e projeções importantes."}
                </p>
              </div>
            </div>
            <Switch
              label="Ativar notificações"
              checked={notifications}
              onCheckedChange={toggleNotifications}
              disabled={notificationPermission === "unsupported"}
            />
          </div>
        </CardContent>
      </Card>

      <Card className="border-[#dfe5ee] bg-white shadow-[0_10px_26px_rgba(16,37,64,0.035)]">
        <CardHeader className="border-b border-[#edf0f5] pb-4">
          <CardTitle className="text-base text-[#102540]">Segurança e acesso</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-[#e1e7f0] bg-[#f7f9fc] p-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#65738a] shadow-sm">
                <Lock size={18} />
              </span>
              <div>
                <p className="text-sm font-extrabold text-[#102540]">Senha de acesso</p>
                <p className="mt-0.5 text-sm text-[#65738a]">Enviaremos as instruções para o seu e-mail.</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleResetPassword}
              className="h-10 w-full rounded-xl border-[#cbd6e5] font-bold text-[#2456cb] hover:bg-[#edf3ff] sm:w-auto"
            >
              Redefinir senha
            </Button>
          </div>

          <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-[#f1c9c5] bg-[#fff7f6] p-4 md:flex-row md:items-center">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 shrink-0 text-[#c94f44]" size={22} />
              <div>
                <h4 className="font-extrabold text-[#102540]">Excluir conta</h4>
                <p className="mt-1 max-w-lg text-sm leading-6 text-[#65738a]">
                  Esta ação apaga seus dados, espaços e histórico financeiro permanentemente.
                </p>
              </div>
            </div>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteAccount}
              disabled={deletingAccount}
              className="h-11 w-full shrink-0 rounded-xl bg-[#d94f49] px-5 font-bold text-white hover:bg-[#c4423d] md:w-auto"
            >
              {deletingAccount ? <Loader2 size={16} className="mr-2 animate-spin" /> : <Trash2 size={16} className="mr-2" />}
              {deletingAccount ? "Excluindo..." : "Excluir minha conta"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
