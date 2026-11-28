import { cn } from "@/lib/utils";

type LogoProps = {
  className?: string;
};

/** A custom C2 monogram: Controle + a dois, legible down to favicon size. */
export function ControleADoisMark({ className }: LogoProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={cn("h-7 w-7", className)}
    >
      <path
        d="M25.3 8.5A12.5 12.5 0 1 0 25.3 31.5"
        stroke="#132743"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      <path
        d="M22 15c1.2-3.2 3.8-5.2 7.2-5.2 4.2 0 7.3 2.7 7.3 6.5 0 2.6-1.4 4.6-3.8 6.3L22 31h14.5"
        stroke="#3767E8"
        strokeWidth="4.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22" cy="15" r="2.4" fill="#F08B72" />
    </svg>
  );
}

export function ControleADoisLogo({ className }: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-3", className)}>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] border border-[#DCE4F0] bg-white shadow-[0_8px_24px_-16px_rgba(15,31,54,.45)]">
        <ControleADoisMark />
      </span>
      <span className="whitespace-nowrap text-[17px] font-extrabold tracking-[-.035em] text-[#132743]">
        Controle <span className="text-[#3767E8]">a dois</span>
      </span>
    </span>
  );
}
