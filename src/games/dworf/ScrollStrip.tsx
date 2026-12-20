import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

export interface StripView { left: number; width: number; total: number }

// A row that scrolls sideways with its own bar, because phones hide or ignore styled scrollbars.
export function ScrollStrip({ label, className, children, focus, extra }: {
  label: string;
  className: string;
  children: ReactNode;
  // Scrolls the element with this data-strip value into view whenever it changes.
  focus?: string | null;
  extra?: (view: StripView, scrollTo: (left: number) => void) => ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<StripView>({ left: 0, width: 1, total: 1 });
  const measure = useCallback(() => {
    const element = box.current;
    if (!element) return;
    const next = { left: Math.round(element.scrollLeft), width: element.clientWidth, total: element.scrollWidth };
    setView(current => current.left === next.left && current.width === next.width && current.total === next.total ? current : next);
  }, []);
  useEffect(() => {
    const element = box.current!;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    for (const child of element.children) observer.observe(child);
    return () => observer.disconnect();
  }, [measure]);
  useEffect(() => {
    const element = box.current;
    const target = focus && [...(element?.querySelectorAll<HTMLElement>("[data-strip]") ?? [])].find(item => item.dataset.strip === focus);
    if (!element || !target || element.scrollWidth <= element.clientWidth) return;
    const offset = target.getBoundingClientRect().left - element.getBoundingClientRect().left;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollTo({ left: element.scrollLeft + offset - (element.clientWidth - target.clientWidth) / 2, behavior: calm ? "auto" : "smooth" });
  }, [focus]);
  const scrollTo = (left: number) => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.current?.scrollTo({ left, behavior: calm ? "auto" : "smooth" });
  };
  const hidden = view.total - view.width;
  return (
    <div className="dworf-strip">
      <div ref={box} className={`dworf-strip-view ${className}`} onScroll={measure}>{children}</div>
      {hidden > 1 && <input type="range" className="dworf-strip-bar" aria-label={label} min={0} max={hidden} step={1} value={Math.min(view.left, hidden)}
        style={{ "--thumb": `${Math.round((view.width - 24) * view.width / view.total)}px` } as CSSProperties}
        onChange={event => { if (box.current) box.current.scrollLeft = Number(event.target.value); }} />}
      {extra?.(view, scrollTo)}
    </div>
  );
}
