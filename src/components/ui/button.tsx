import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "destructive" | "outline" | "ghost" | "link";
  size?: "default" | "sm" | "lg" | "icon";
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", ...props }, ref) => {
    const variants = {
      default:
        "bg-[#3767e8] text-white hover:bg-[#2854cf] shadow-[0_12px_28px_-16px_rgba(55,103,232,.65)]",
      destructive:
        "border border-[#f0cbc5] bg-[#fff1ee] text-[#c85145] hover:bg-[#ffe7e2]",
      outline:
        "border border-[#d9e0ea] bg-white text-[#526176] hover:border-[#b9c3d1] hover:bg-[#f7f9fc]",
      ghost: "text-[#68758a] hover:bg-[#f1f4f8] hover:text-[#132743]",
      link: "text-[#3767e8] underline-offset-4 hover:text-[#2854cf] hover:underline",
    };

    const sizes = {
      default: "h-11 px-4 py-2",
      sm: "h-10 rounded-lg px-3",
      lg: "h-12 rounded-lg px-8",
      icon: "h-11 w-11",
    };

    return (
      <button
        className={cn(
          "inline-flex items-center justify-center whitespace-nowrap rounded-xl text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3767e8]/35 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
          variants[variant],
          sizes[size],
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button };
