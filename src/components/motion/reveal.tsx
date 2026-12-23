import type { HTMLAttributes, ReactNode } from "react";

type Tag = "div" | "section" | "li" | "article" | "header" | "ul" | "ol" | "p" | "span";

type Props = Omit<HTMLAttributes<HTMLElement>, "children"> & {
  as?: Tag;
  children: ReactNode;
  /** Früher Einblend-Animation. Inhalte sind jetzt immer sofort sichtbar, die Angaben bleiben ohne Wirkung. */
  delay?: number;
  y?: number;
  x?: number;
  amount?: number;
  stagger?: number;
};

function Plain({ as: Comp = "div", children, delay, y, x, amount, stagger, ...rest }: Props) {
  void [delay, y, x, amount, stagger];
  return <Comp {...rest}>{children}</Comp>;
}

export const Reveal = Plain;
export const Stagger = Plain;
export const StaggerItem = Plain;
