"use client";

import { useEffect, useState } from "react";
import { DashboardNavigation } from "@/components/dashboard-navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase-client";
import { GlobalFinancialAssistant } from "@/components/assistant/global-financial-assistant";
import { FinanceProvider } from "@/hooks/use-finance";
import { AuthProvider } from "@/contexts/auth-context";
import { WorkspaceProvider } from "@/contexts/workspace-context";
import { PreferencesProvider } from "@/contexts/preferences-context";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [userInitials, setUserInitials] = useState("US");
  const [userEmail, setUserEmail] = useState("");
  const [userName, setUserName] = useState("");

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUserEmail(user.email || "");
        setUserName(user.displayName || "Usuário");
        if (user.displayName) {
          const names = user.displayName.trim().split(" ");
          setUserInitials((names[0][0] + (names[1]?.[0] || "")).toUpperCase());
        } else if (user.email) {
          setUserInitials(user.email.substring(0, 2).toUpperCase());
        }
      }
    });
    return () => unsub();
  }, []);

  return (
    <AuthProvider>
      <WorkspaceProvider>
        <PreferencesProvider>
          <FinanceProvider>
            <div className="app-shell flex h-dvh w-full flex-col overflow-hidden bg-[#f4f7fb] text-[#102540] lg:flex-row">
              <DashboardNavigation
                userInitials={userInitials}
                userName={userName}
                userEmail={userEmail}
              />

              <main className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                <div className="custom-scrollbar flex-1 overflow-y-auto px-4 pb-28 pt-5 sm:px-6 sm:pt-7 lg:px-8 lg:pb-10 lg:pt-8 2xl:px-10">
                  <div className="mx-auto w-full max-w-[1460px]">{children}</div>
                </div>
              </main>
              <GlobalFinancialAssistant />
            </div>
          </FinanceProvider>
        </PreferencesProvider>
      </WorkspaceProvider>
    </AuthProvider>
  );
}
