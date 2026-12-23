import type { ReactNode } from "react";

type Props = { children: ReactNode; className?: string };

/** Titelbild. Der leichte Zoom beim Scrollen kommt aus dem CSS (.mg-parallax-layer). */
export function ParallaxMedia({ children, className }: Props) {
  return (
    <div className={className}>
      <div className="mg-parallax-layer">{children}</div>
    </div>
  );
}

export function ScrollFadeOut({ children, className }: Props) {
  return <div className={className}>{children}</div>;
}

export function ParallaxFloat({ children, className }: Props) {
  return <div className={className}>{children}</div>;
}
