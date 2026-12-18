import { useLayoutEffect, useRef, useState } from "react";
import type { Screen } from "./layout";

// The same condition as the touch rules in styles.css.
const TOUCH = "(pointer: coarse), (max-width: 700px)";
// Below this a desktop window scrolls instead of shrinking the game further.
const MIN_DESKTOP_HEIGHT = 480;

// Measures the space for the game: the full width, from the stage's top to the bottom of the window.
export function useStage() {
  const ref = useRef<HTMLDivElement>(null);
  const [screen, setScreen] = useState<Screen | null>(null);
  useLayoutEffect(() => {
    const stage = ref.current;
    if (!stage) return;
    const touch = window.matchMedia(TOUCH);
    const measure = () => {
      const top = stage.getBoundingClientRect().top + window.scrollY;
      const free = Math.floor(window.innerHeight - top);
      const next = { width: stage.clientWidth, height: touch.matches ? free : Math.max(MIN_DESKTOP_HEIGHT, free), touch: touch.matches };
      setScreen(current => (current && current.width === next.width && current.height === next.height && current.touch === next.touch ? current : next));
    };
    measure();
    // Notices above the stage change the page's height and push the stage down.
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    if (stage.parentElement) observer.observe(stage.parentElement);
    window.addEventListener("resize", measure);
    touch.addEventListener("change", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      touch.removeEventListener("change", measure);
    };
  }, []);
  return { ref, screen };
}
