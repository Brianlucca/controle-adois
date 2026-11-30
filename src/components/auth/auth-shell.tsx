import Link from "next/link";
import { Check, Heart, Sparkles } from "lucide-react";
import { ControleADoisLogo } from "@/components/controle-adois-logo";

type AuthShellProps = {
  children: React.ReactNode;
  mode: "login" | "register";
};

const content = {
  login: {
    eyebrow: "O nosso espaço continua daqui",
    title: "Que bom ter vocês de volta.",
    description:
      "Entrem, confiram o mês e sigam com o plano que construíram juntos.",
  },
  register: {
    eyebrow: "Um começo leve para os dois",
    title: "Organizar o dinheiro pode ser gostoso.",
    description:
      "Criem o primeiro acesso agora. O espaço do casal ganha forma lá dentro.",
  },
} as const;

export function AuthShell({ children, mode }: AuthShellProps) {
  const copy = content[mode];

  return (
    <main className="auth-shell min-h-dvh">
      <section className="auth-panel">
        <div className="auth-panel-inner">
          <Link href="/" aria-label="Voltar para a página inicial">
            <ControleADoisLogo className="auth-logo" />
          </Link>
          <div className="auth-form-wrap">{children}</div>
          <p className="auth-footnote">
            Feito para casais que querem decidir com clareza.
          </p>
        </div>
      </section>

      <aside className="auth-story" aria-hidden="true">
        <div className="auth-story-orb auth-story-orb-one" />
        <div className="auth-story-orb auth-story-orb-two" />
        <div className="auth-story-copy">
          <span className="auth-story-kicker">
            <Sparkles size={15} /> {copy.eyebrow}
          </span>
          <h2>{copy.title}</h2>
          <p>{copy.description}</p>
        </div>

        <div className="auth-board">
          <div className="auth-board-top">
            <span>
              <Heart size={16} fill="currentColor" /> Nosso mês
            </span>
            <span className="auth-avatar-pair">
              <i>J</i>
              <i>M</i>
            </span>
          </div>
          <div className="auth-balance-card">
            <span>Saldo previsto</span>
            <strong>R$ 4.820,00</strong>
            <small>Depois das contas do mês</small>
          </div>
          <div className="auth-board-grid">
            <div className="auth-mini-card">
              <span>Meta da viagem</span>
              <strong>72%</strong>
              <i><b /></i>
            </div>
            <div className="auth-mini-card auth-mini-checks">
              <span><Check size={13} /> Aluguel</span>
              <span><Check size={13} /> Mercado</span>
              <span className="is-pending">Internet</span>
            </div>
          </div>
        </div>

        <span className="auth-sticker auth-sticker-one">sem planilha ✦</span>
        <span className="auth-sticker auth-sticker-two">feito a dois</span>
      </aside>
    </main>
  );
}
