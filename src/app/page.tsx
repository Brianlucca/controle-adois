import Link from "next/link";
import {
  BellRing,
  CalendarCheck2,
  Check,
  Heart,
  HeartHandshake,
  LockKeyhole,
  PiggyBank,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Target,
  UsersRound,
  WalletCards,
} from "lucide-react";
import {
  ControleADoisLogo,
  ControleADoisMark,
} from "@/components/controle-adois-logo";

function CoupleBoard() {
  return (
    <div className="couple-board" aria-label="Exemplo visual do produto">
      <div className="couple-board-window">
        <div className="couple-board-head">
          <span className="couple-board-brand">
            <ControleADoisMark className="h-5 w-5" /> Nosso espaço
          </span>
          <span className="couple-board-people"><i>J</i><i>M</i></span>
        </div>
        <div className="couple-board-content">
          <div className="couple-board-welcome">
            <span>Novembro</span>
            <h2>Oi, dupla! Como está o mês?</h2>
          </div>
          <div className="couple-balance">
            <span>Saldo disponível</span>
            <strong>R$ 5.480,30</strong>
            <div>
              <p><small>A receber</small><b>R$ 2.200,00</b></p>
              <p><small>Saldo previsto</small><b>R$ 4.820,00</b></p>
            </div>
          </div>
          <div className="couple-board-grid">
            <article className="couple-goal">
              <div><Target size={17} /><span>Viagem dos sonhos</span></div>
              <strong>72%</strong><i><b /></i><small>R$ 7.200 de R$ 10.000</small>
            </article>
            <article className="couple-tasks">
              <span>Próximos juntos</span>
              <p><i className="done"><Check size={12} /></i><b>Aluguel</b><small>pago</small></p>
              <p><i><CalendarCheck2 size={12} /></i><b>Internet</b><small>dia 28</small></p>
              <p><i><ReceiptText size={12} /></i><b>Mercado</b><small>R$ 320</small></p>
            </article>
          </div>
        </div>
      </div>
      <span className="couple-note couple-note-one">sem “você esqueceu” ✦</span>
      <span className="couple-note couple-note-two">plano dos dois</span>
      <span className="couple-demo-label">Exemplo visual</span>
    </div>
  );
}

const spaces = [
  [WalletCards, "Seu", "Autonomia sem segredo.", "Cada pessoa continua entendendo suas contas e responsabilidades.", "blue"],
  [Heart, "Meu", "Contexto sem cobrança.", "O que importa aparece com clareza, sem transformar conversa em auditoria.", "coral"],
  [UsersRound, "Nosso", "Um plano que é do casal.", "Receitas, despesas, orçamentos e decisões no mesmo espaço.", "lime"],
] as const;

const steps = [
  [UsersRound, "Criem o espaço de vocês", "Comecem com um acesso e organizem a vida financeira do casal no próprio ritmo."],
  [ReceiptText, "Registrem o que importa", "Contas, receitas, despesas e transferências ganham lugar e contexto."],
  [Sparkles, "Decidam olhando para frente", "Saldo previsto, limites e ciclos ajudam a escolher o próximo passo."],
] as const;

export default function LandingPage() {
  return (
    <div className="landing-page">
      <header className="landing-header">
        <div className="landing-nav-wrap">
          <Link href="/" aria-label="Controle A Dois — início"><ControleADoisLogo className="landing-logo" /></Link>
          <nav aria-label="Navegação principal">
            <a href="#por-que">Por que a dois?</a><a href="#produto">O produto</a><a href="#seguranca">Segurança</a>
          </nav>
          <div className="landing-nav-actions">
            <Link href="/auth/login" className="landing-login-link">Entrar</Link>
            <Link href="/auth/register" className="landing-main-button">Criar nosso espaço</Link>
          </div>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-hero-blob landing-hero-blob-one" /><div className="landing-hero-blob landing-hero-blob-two" />
          <div className="landing-hero-grid">
            <div className="landing-hero-copy">
              <span className="landing-pill"><HeartHandshake size={16} /> Dinheiro em dupla, sem climão</span>
              <h1>Façam as pazes com o <em>dinheiro do mês.</em></h1>
              <p>Um espaço simples para organizar contas, enxergar o que vem pela frente e decidir juntos — sem planilha e sem interrogatório.</p>
              <div className="landing-hero-actions">
                <Link href="/auth/register" className="landing-main-button landing-main-button-large">Começar a dois</Link>
                <a href="#produto" className="landing-soft-button">Ver como funciona</a>
              </div>
              <div className="landing-proof-line">
                <span><Check size={14} /> Feito para casais</span><span><Check size={14} /> Começo rápido</span><span><Check size={14} /> Dados organizados por espaço</span>
              </div>
            </div>
            <CoupleBoard />
          </div>
        </section>

        <section id="por-que" className="landing-together">
          <div className="landing-section-heading">
            <span>Vida real, números reais</span>
            <h2>Seu, meu e nosso.<br /><em>Sem precisar misturar tudo.</em></h2>
            <p>Organização compartilhada não precisa apagar a individualidade de ninguém.</p>
          </div>
          <div className="landing-space-grid">
            {spaces.map(([Icon, label, title, text, color]) => (
              <article key={label} className={`landing-space-card is-${color}`}>
                <div><Icon size={22} /><span>{label}</span></div><h3>{title}</h3><p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="produto" className="landing-product">
          <div className="landing-product-intro"><span>Leve por fora. Organizado por dentro.</span><h2>Tudo que o mês pede.<br /><em>Nada que complique.</em></h2></div>
          <div className="landing-bento">
            <article className="landing-bento-card landing-bento-main">
              <div className="landing-card-title"><PiggyBank size={21} /><span>Visão que antecipa</span></div>
              <h3>Saibam o que sobra antes de chegar ao fim do mês.</h3><p>O saldo previsto reúne o que já existe, o que vai entrar e as contas pendentes.</p>
              <div className="forecast-demo"><span>Saldo previsto</span><strong>R$ 4.820,00</strong><div><i /><i /><i /><i /><i /></div></div>
            </article>
            <article className="landing-bento-card landing-bento-alerts">
              <div className="landing-card-title"><BellRing size={21} /><span>Contas no radar</span></div><h3>Lembretes sem virar cobrança.</h3>
              <div className="alert-demo"><CalendarCheck2 size={18} /><span><b>Internet</b><small>vence em 3 dias</small></span><strong>R$ 119,90</strong></div>
              <div className="alert-demo is-paid"><Check size={18} /><span><b>Aluguel</b><small>tudo certo</small></span><strong>Pago</strong></div>
            </article>
            <article className="landing-bento-card landing-bento-budget">
              <div className="landing-card-title"><Target size={21} /><span>Orçamento possível</span></div><h3>Limites que ajudam, não castigam.</h3><div className="budget-ring"><span>68<small>%</small></span></div><p>Acompanhem o realizado e a projeção do ciclo.</p>
            </article>
            <article className="landing-bento-card landing-bento-history">
              <div className="landing-card-title"><ReceiptText size={21} /><span>Histórico claro</span></div><h3>Cada movimento no lugar certo.</h3><p>Receitas, despesas e transferências organizadas para os dois entenderem.</p>
              <div className="history-demo"><span><i>☕</i><b>Café de sábado</b><small>− R$ 42,00</small></span><span><i>⌂</i><b>Conta da casa</b><small>− R$ 180,00</small></span></div>
            </article>
          </div>
        </section>

        <section className="landing-how"><div className="landing-how-inner">
          <div className="landing-section-heading is-light"><span>Do primeiro acesso à rotina</span><h2>Fácil de começar.<br /><em>Gostoso de continuar.</em></h2></div>
          <div className="landing-step-grid">{steps.map(([Icon, title, text]) => <article key={title}><Icon size={24} /><h3>{title}</h3><p>{text}</p></article>)}</div>
        </div></section>

        <section id="seguranca" className="landing-security">
          <div className="landing-security-card">
            <div className="landing-security-icon"><ShieldCheck size={38} /></div>
            <div><span>Segurança sem letra miúda</span><h2>O espaço é de vocês.</h2><p>Acesso autenticado, dados separados por espaço e operações importantes com histórico.</p></div>
            <div className="landing-security-list"><p><LockKeyhole size={17} /> Sessão protegida</p><p><UsersRound size={17} /> Acesso por participante</p><p><ReceiptText size={17} /> Registro de operações</p></div>
          </div>
        </section>

        <section className="landing-final-cta">
          <span className="landing-final-heart"><Heart fill="currentColor" size={24} /></span><p>Uma conversa mais leve começa com uma visão mais clara.</p><h2>Vamos colocar o mês<br />no mesmo ritmo?</h2><Link href="/auth/register" className="landing-main-button landing-main-button-large">Criar nosso espaço</Link>
        </section>
      </main>

      <footer className="landing-footer"><ControleADoisLogo className="landing-logo" /><p>Finanças para a vida que vocês estão construindo.</p><div><Link href="/auth/login">Entrar</Link><a href="#seguranca">Segurança</a><span>© {new Date().getFullYear()}</span></div></footer>
    </div>
  );
}
