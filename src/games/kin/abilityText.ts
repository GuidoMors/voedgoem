const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
// Starts with a capital. In a link, "[[army|armies]]", only the visible word changes.
const capital = (text: string) => text.startsWith("[[")
  ? text.replace(/^\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/, (_, target: string, shown = target) => upper(shown) === target ? `[[${target}]]` : `[[${target}|${upper(shown)}]]`)
  : upper(text);

// Splits the text of an ability into its conditions, with their brackets, and its effect.
// The rulebook puts the conditions first: "[2 [[mana]]] - (6 [[virtue]]): effect", with a cost in [ ] and a requirement in ( ).
export function splitAbility(text: string): { condition: string | null; effect: string } {
  const conditions: string[] = [];
  let rest = text.trim();
  while (rest.startsWith("(") || (rest.startsWith("[") && !rest.startsWith("[["))) {
    const [open, close] = rest[0] === "(" ? ["(", ")"] : ["[", "]"];
    let depth = 0;
    const end = [...rest].findIndex(letter => { if (letter === open) depth++; else if (letter === close) depth--; return depth === 0; });
    if (end < 0) break;
    conditions.push(rest.slice(0, end + 1));
    rest = rest.slice(end + 1).replace(/^\s*[-:]?\s*/, "");
  }
  if (conditions.length === 0 || !rest) return { condition: null, effect: text };
  return { condition: conditions.join(" - "), effect: capital(rest) };
}
