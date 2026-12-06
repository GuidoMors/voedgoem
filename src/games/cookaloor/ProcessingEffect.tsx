import type { CookaloorItem } from "./types";
import { ProcessingProgress } from "./ProcessingProgress";

export function ProcessingEffect({ item, cell = 64, centerY = 32 }: { item: CookaloorItem; cell?: number; centerY?: number }) {
  if (!item.progressType) return null;
  const action = item.progressType;
  const scale = cell / 64;
  const cooking = action === "cook";
  const cleaning = action === "clean";
  const frames = cooking ? 3 : 8;
  const size = cooking ? [59.4, 101.52] : cleaning ? [94.5, 81] : [80, 63];
  const offset = cooking ? [28.1, 49.08] : cleaning ? [33.5, 34.5] : [32, 33.6];
  return (
    <>
      {item.processingActive && (
        <div
          className={`cookaloor-processing-animation cookaloor-${action}-animation`}
          aria-hidden="true"
          style={{ left: cell / 2 - offset[0] * scale, top: centerY - offset[1] * scale, width: size[0] * scale, height: size[1] * scale }}
        >
          {Array.from({ length: frames }, (_, frame) => (
            <img
              key={frame}
              src={`/cookaloor/effects/${action}/${frame}.png`}
              alt=""
              style={cooking
                ? { animationName: `cookaloor-cook-${frame}` }
                : { animationDelay: `${(frame - frames) * (cleaning ? 1 / 12 : 0.2)}s` }}
            />
          ))}
        </div>
      )}
      <ProcessingProgress
        action={action}
        progress={item.progress}
        max={item.progressMax}
        style={{
          left: cell / 2 - 30 * scale,
          top: centerY - (28.5 + Math.max(0, item.ingredients.length - 1) * 6) * scale,
          width: 56 * scale,
          height: Math.max(4, 5 * scale)
        }}
      />
    </>
  );
}
