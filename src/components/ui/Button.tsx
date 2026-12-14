import type { ButtonHTMLAttributes, ReactNode } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  tone?: "primary" | "outline" | "ghost";
  className?: string;
}

export default function Button({
  children,
  tone = "primary",
  className = "",
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button type={type} className={`btn btn-${tone} ${className}`} {...rest}>
      {children}
    </button>
  );
}
