import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";
import "./landing.css";
import "./app-theme.css";
import { PwaRegister } from "@/components/pwa-register";
import { AppFeedbackProvider } from "@/components/ui/app-feedback-provider";

const manrope = Manrope({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-manrope",
});

export const metadata: Metadata = {
  title: "Controle A Dois",
  icons: {
    icon: "/app-icon.svg?v=2",
    apple: "/app-icon.svg?v=2",
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Controle A Dois",
  },
  description: "Gestão financeira compartilhada",
};

export const viewport: Viewport = {
  themeColor: "#132743",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body className={`${manrope.className} ${manrope.variable} bg-[#f7f9fc] text-[#132743] antialiased`}>
        <PwaRegister />
        <AppFeedbackProvider>{children}</AppFeedbackProvider>
      </body>
    </html>
  );
}
