"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  updateProfile,
} from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { AlertCircle, Check, Eye, EyeOff, Loader2 } from "lucide-react";
import { auth } from "@/lib/firebase-client";
import { ensurePersonalWorkspace } from "@/actions/workspace-actions";
import { recordTermsAcceptance } from "@/actions/auth-actions";
import { AuthShell } from "@/components/auth/auth-shell";
import { TermsModal } from "@/components/terms-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function RegisterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    const storedAcceptance = localStorage.getItem("termsAccepted") === "true";
    if (storedAcceptance) setTermsAccepted(true);
  }, []);

  async function handleAcceptTerms(userAgent: string) {
    try {
      await recordTermsAcceptance("anonymous", userAgent);
    } finally {
      localStorage.setItem("termsAccepted", "true");
      setTermsAccepted(true);
      setShowTermsModal(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (password.length < 6) {
      setError("Crie uma senha com pelo menos 6 caracteres.");
      return;
    }
    if (password !== confirmPassword) {
      setError("As senhas ainda não são iguais.");
      return;
    }
    if (!termsAccepted) {
      setShowTermsModal(true);
      return;
    }

    setLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      await updateProfile(user, { displayName: name });
      await ensurePersonalWorkspace(await user.getIdToken(), email);
      await sendEmailVerification(user);
      await recordTermsAcceptance("anonymous", navigator.userAgent);
      router.push("/auth/verify");
    } catch (caughtError) {
      const errorCode = caughtError instanceof FirebaseError ? caughtError.code : "";
      if (errorCode === "auth/email-already-in-use") {
        setError("Este e-mail já tem uma conta. Que tal entrar?");
      } else if (errorCode === "auth/invalid-email") {
        setError("Confira o formato do e-mail informado.");
      } else {
        setError("Não foi possível criar a conta agora. Confira os dados e tente novamente.");
      }
    } finally {
      setLoading(false);
    }
  }

  const hasMinimumPassword = password.length >= 6;
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;

  return (
    <AuthShell mode="register">
      <div className="w-full">
        <span className="text-xs font-extrabold uppercase tracking-[.14em] text-[#6978e8]">Leva só um minutinho</span>
        <h1 className="mt-3 text-[2.55rem] font-black leading-[1.02] tracking-[-.055em] text-[#17352f]">Primeiro, o seu acesso.</h1>
        <p className="mt-3 text-[15px] leading-6 text-[#6d7c77]">Depois vocês personalizam o espaço do casal com calma.</p>

        <form onSubmit={handleRegister} className="mt-7 space-y-4">
          <div className="space-y-2">
            <label htmlFor="register-name" className="text-sm font-extrabold text-[#29453f]">Como podemos chamar você?</label>
            <Input id="register-name" name="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required placeholder="Seu nome" className="h-14 rounded-2xl border-[#d8ddd5] px-4 text-base focus-visible:border-[#6978e8] focus-visible:ring-[#6978e8]/15" />
          </div>

          <div className="space-y-2">
            <label htmlFor="register-email" className="text-sm font-extrabold text-[#29453f]">E-mail</label>
            <Input type="email" id="register-email" name="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="voce@email.com" className="h-14 rounded-2xl border-[#d8ddd5] px-4 text-base focus-visible:border-[#6978e8] focus-visible:ring-[#6978e8]/15" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="register-password" className="text-sm font-extrabold text-[#29453f]">Crie uma senha</label>
              <div className="relative">
                <Input type={showPassword ? "text" : "password"} id="register-password" name="new-password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="6 ou mais caracteres" className="h-14 rounded-2xl border-[#d8ddd5] px-4 pr-11 text-sm focus-visible:border-[#6978e8] focus-visible:ring-[#6978e8]/15" />
                <button type="button" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? "Ocultar senhas" : "Mostrar senhas"} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#788681] hover:bg-[#f1f3ee]">{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
              </div>
            </div>
            <div className="space-y-2">
              <label htmlFor="register-password-confirmation" className="text-sm font-extrabold text-[#29453f]">Repita a senha</label>
              <Input type={showPassword ? "text" : "password"} id="register-password-confirmation" name="new-password-confirmation" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required placeholder="Digite novamente" className={`h-14 rounded-2xl px-4 text-sm focus-visible:ring-[#6978e8]/15 ${passwordsMatch ? "border-[#79a985] bg-[#f5faed]" : "border-[#d8ddd5]"}`} />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-[11px] font-bold">
            <span className={`flex items-center gap-1 rounded-full px-2.5 py-1 ${hasMinimumPassword ? "bg-[#edf7e4] text-[#397154]" : "bg-[#f0f2ed] text-[#7b8883]"}`}><Check size={12} /> 6 ou mais caracteres</span>
            <span className={`flex items-center gap-1 rounded-full px-2.5 py-1 ${passwordsMatch ? "bg-[#edf7e4] text-[#397154]" : "bg-[#f0f2ed] text-[#7b8883]"}`}><Check size={12} /> Senhas iguais</span>
          </div>

          <div className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-xs ${termsAccepted ? "border-[#cfe3bf] bg-[#f3f9eb] text-[#397154]" : "border-[#e0e3dc] bg-white text-[#66756f]"}`}>
            <span className="flex items-center gap-2 font-semibold">{termsAccepted && <Check size={15} />} {termsAccepted ? "Termos aceitos" : "Leia e aceite os termos antes de criar a conta"}</span>
            <button type="button" onClick={() => setShowTermsModal(true)} className="shrink-0 font-extrabold text-[#5c69ce] hover:underline">{termsAccepted ? "Rever" : "Ler termos"}</button>
          </div>

          {error && <div role="alert" className="flex items-start gap-3 rounded-2xl border border-[#f3c8c0] bg-[#fff0ed] p-4 text-sm font-semibold text-[#a84135]"><AlertCircle size={18} className="mt-0.5 shrink-0" /><span>{error}</span></div>}

          <Button type="submit" disabled={loading} className="h-14 w-full rounded-2xl bg-[#17352f] text-base text-white shadow-none hover:bg-[#244a42]">
            {loading ? <><Loader2 className="mr-2 animate-spin" size={18} /> Criando seu espaço...</> : "Criar meu acesso"}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-[#6d7c77]">Já tem uma conta? <Link href="/auth/login" className="font-extrabold text-[#5c69ce] hover:underline">Entrar agora</Link></p>
      </div>

      <TermsModal isOpen={showTermsModal} onAccept={handleAcceptTerms} onDecline={() => setShowTermsModal(false)} />
    </AuthShell>
  );
}
