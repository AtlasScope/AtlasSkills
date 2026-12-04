// Library text marks code with backticks (`isPaid`). Shows those spans as inline code instead of raw backticks.
export function Ticks({ text }: { text: string }) {
  const parts = text.split(/`([^`]+)`/);
  return <>{parts.map((s, i) => (i % 2 ? <code key={i} translate="no">{s}</code> : s))}</>;
}
