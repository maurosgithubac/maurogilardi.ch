type Props = { to: number; prefix?: string; suffix?: string; className?: string };

/** Zahl mit fester Schreibweise: Node und Browser liefern für de-CH unterschiedliche Apostrophe. */
export function CountUp({ to, prefix = "", suffix = "", className }: Props) {
  return (
    <span className={className}>
      {prefix}
      {String(to).replace(/\B(?=(\d{3})+(?!\d))/g, "’")}
      {suffix}
    </span>
  );
}
