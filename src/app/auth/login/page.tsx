"use client";

import { useState } from "react";
import Link from "next/link";
import {
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
} from "firebase/auth";
import { FirebaseError } from "firebase/app";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Mail,
  X,
} from "lucide-react";
import { auth } from "@/lib/firebase-client";
import { createClientSession } from "@/lib/auth/client-session";
import { ensurePersonalWorkspace } from "@/actions/workspace-actions";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMessage, setForgotMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      const idToken = await user.getIdToken();
      const result = await createClientSession(idToken);

      if (!result.success) {
        await signOut(auth);
        setError(result.error || "Erro ao iniciar sessão.");
        setLoading(false);
        return;
      }

      const workspace = await ensurePersonalWorkspace(idToken, user.email || email);
      if (workspace.error) {
        await signOut(auth);
        setError("Não foi possível carregar seu espaço. Tente novamente.");
        setLoading(false);
        return;
      }

      window.location.replace("/dashboard");
    } catch (caughtError) {
      const errorCode = caughtError instanceof FirebaseError ? caughtError.code : "";
      if (["auth/invalid-credential", "auth/user-not-found", "auth/wrong-password"].includes(errorCode)) {
        setError("E-mail ou senha incorretos.");
      } else if (errorCode === "auth/too-many-requests") {
        setError("Muitas tentativas. Tente novamente mais tarde.");
      } else {
        setError("Ocorreu um erro ao entrar.");
      }
      setLoading(false);
    }
  }

  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault();
    setForgotLoading(true);
    setForgotMessage(null);

    try {
      await sendPasswordResetEmail(auth, forgotEmail);
      setForgotMessage({
        type: "success",
        text: "Se o e-mail estiver cadastrado, você receberá um link de recuperação.",
      });
      setForgotEmail("");
    } catch (caughtError) {
      const errorCode = caughtError instanceof FirebaseError ? caughtError.code : "";
      if (errorCode === "auth/invalid-email") {
        setForgotMessage({ type: "error", text: "Confira o formato do e-mail." });
      } else if (errorCode === "auth/user-not-found") {
        setForgotMessage({
          type: "success",
          text: "Se o e-mail estiver cadastrado, você receberá um link de recuperação.",
        });
        setForgotEmail("");
      } else {
        setForgotMessage({ type: "error", text: "Não foi possível enviar agora. Tente novamente." });
      }
    } finally {
      setForgotLoading(false);
    }
  }

  function openPasswordReset() {
    setForgotEmail(email);
    setForgotMessage(null);
    setShowForgotModal(true);
  }

  return (
    <AuthShell mode="login">
      <div className="w-full">
        <span className="text-xs font-extrabold uppercase tracking-[.14em] text-[#6978e8]">Bom ver você por aqui</span>
        <h1 className="mt-3 text-[2.55rem] font-black leading-[1.02] tracking-[-.055em] text-[#17352f]">Entre no espaço de vocês.</h1>
        <p className="mt-3 text-[15px] leading-6 text-[#6d7c77]">Dois campos e vocês já voltam para o plano do mês.</p>

        <form onSubmit={handleLogin} className="mt-8 space-y-5">
          <div className="space-y-2">
            <label htmlFor="login-email" className="text-sm font-extrabold text-[#29453f]">E-mail</label>
            <Input
              type="email"
              id="login-email"
              name="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="voce@email.com"
              className="h-14 rounded-2xl border-[#d8ddd5] bg-white px-4 text-base focus-visible:border-[#6978e8] focus-visible:ring-[#6978e8]/15"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-4">
              <label htmlFor="login-password" className="text-sm font-extrabold text-[#29453f]">Senha</label>
              <button type="button" onClick={openPasswordReset} className="text-xs font-extrabold text-[#5c69ce] hover:underline">Esqueci minha senha</button>
            </div>
            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                id="login-password"
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="Digite sua senha"
                className="h-14 rounded-2xl border-[#d8ddd5] bg-white px-4 pr-12 text-base focus-visible:border-[#6978e8] focus-visible:ring-[#6978e8]/15"
              />
              <button
                type="button"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                className="absolute right-4 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#788681] hover:bg-[#f1f3ee] hover:text-[#17352f]"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-3 rounded-2xl border border-[#f3c8c0] bg-[#fff0ed] p-4 text-sm font-semibold text-[#a84135]">
              <AlertCircle size={18} className="mt-0.5 shrink-0" /><span>{error}</span>
            </div>
          )}

          <Button type="submit" disabled={loading} className="h-14 w-full rounded-2xl bg-[#17352f] text-base text-white shadow-none hover:bg-[#244a42]">
            {loading ? <><Loader2 className="mr-2 animate-spin" size={18} /> Entrando...</> : "Entrar no nosso espaço"}
          </Button>
        </form>

        <p className="mt-7 text-center text-sm text-[#6d7c77]">
          Primeira vez por aqui? <Link href="/auth/register" className="font-extrabold text-[#5c69ce] hover:underline">Criar uma conta</Link>
        </p>
      </div>

      {showForgotModal && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-[#17352f]/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="password-reset-title">
          <div className="relative w-full max-w-md rounded-[26px] bg-[#fffdf8] p-6 shadow-2xl sm:p-8">
            <button type="button" onClick={() => setShowForgotModal(false)} aria-label="Fechar" className="absolute right-5 top-5 rounded-xl p-2 text-[#788681] hover:bg-[#f0f2ed]"><X size={19} /></button>
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#dfe3ff] text-[#5c69ce]"><LockKeyhole size={23} /></div>
            <h2 id="password-reset-title" className="mt-5 text-2xl font-black tracking-[-.04em] text-[#17352f]">Vamos recuperar seu acesso.</h2>
            <p className="mt-2 text-sm leading-6 text-[#6d7c77]">Informe seu e-mail. Se houver uma conta, enviaremos as instruções.</p>
            <form onSubmit={handleForgotPassword} className="mt-6 space-y-4">
              <div className="space-y-2">
                <label htmlFor="forgot-email" className="text-sm font-extrabold text-[#29453f]">E-mail</label>
                <div className="relative"><Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#85918d]" /><Input type="email" id="forgot-email" autoComplete="email" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} required placeholder="voce@email.com" className="h-14 rounded-2xl pl-11 text-base" /></div>
              </div>
              {forgotMessage && <div aria-live="polite" className={`flex gap-3 rounded-2xl p-4 text-sm font-semibold ${forgotMessage.type === "success" ? "bg-[#edf7e4] text-[#397154]" : "bg-[#fff0ed] text-[#a84135]"}`}>{forgotMessage.type === "success" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}<span>{forgotMessage.text}</span></div>}
              <Button type="submit" disabled={forgotLoading || forgotMessage?.type === "success"} className="h-14 w-full rounded-2xl bg-[#17352f] text-white shadow-none hover:bg-[#244a42]">{forgotLoading ? <Loader2 className="animate-spin" /> : "Enviar link de acesso"}</Button>
            </form>
          </div>
        </div>
      )}
    </AuthShell>
  );
}
