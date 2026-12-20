// Curly lettering with a thick outline, like the Cookaloor logo. The outline is drawn by a copy behind the text.
export function Balloon({ text, className = "" }: { text: string | number; className?: string }) {
  return <span className={`ck-balloon${className ? ` ${className}` : ""}`} data-text={text}>{text}</span>;
}
