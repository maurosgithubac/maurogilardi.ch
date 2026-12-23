type Props = {
  text: string;
  as?: "h1" | "h2" | "h3" | "p" | "span";
  className?: string;
  id?: string;
};

/** Titel ohne Einblend-Animation: sofort lesbar. */
export function SplitText({ text, as: Tag = "h2", className, id }: Props) {
  return (
    <Tag id={id} className={className}>
      {text}
    </Tag>
  );
}
