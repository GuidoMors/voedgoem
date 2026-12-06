import type { CookaloorDirection, CookaloorPlayer } from "./types";
import { ProcessingProgress } from "./ProcessingProgress";
import { ItemStack } from "./ItemStack";

const HOLD_POSES: Record<CookaloorDirection, { x: number; y: number; panAngle: number; behind: boolean }> = {
  down: { x: 0, y: 0.1, panAngle: 0, behind: false },
  "down-right": { x: 0.15, y: 0.15, panAngle: -45, behind: false },
  right: { x: 0.5, y: 0.25, panAngle: -90, behind: false },
  "up-right": { x: 0.42, y: 0.35, panAngle: -135, behind: true },
  up: { x: 0, y: 0.5, panAngle: 180, behind: true },
  "up-left": { x: -0.42, y: 0.35, panAngle: 135, behind: true },
  left: { x: -0.5, y: 0.25, panAngle: 90, behind: false },
  "down-left": { x: -0.15, y: 0.15, panAngle: 45, behind: false }
};

export function HeldItems({ hands, direction, avatarWidth }: {
  hands: CookaloorPlayer["hands"];
  direction: CookaloorDirection;
  avatarWidth: number;
}) {
  const pose = HOLD_POSES[direction];
  const scale = avatarWidth / 70;
  const ingredientWidth = 40 * scale;
  const ingredientHeight = 42 * scale;
  const stackStep = 6 * scale;
  const left = avatarWidth * (0.5 + pose.x) - ingredientWidth / 2;
  // The contained avatar image starts one quarter-height into its 150% canvas box.
  const top = avatarWidth * 1.5 * (1.25 - pose.y) - ingredientHeight / 2;

  return (
    <>
      <div
        className="cookaloor-held-stack"
        style={{
          left,
          top: `calc(${top}px + var(--cookaloor-avatar-offset))`,
          width: ingredientWidth,
          height: ingredientHeight,
          zIndex: pose.behind ? -1 : 3
        }}
      >
        <ItemStack hands={hands} scale={scale} held panAngle={pose.panAngle} />
      </div>
      {hands.progressType && (
        <ProcessingProgress
          action={hands.progressType}
          progress={hands.progress}
          max={hands.progressMax}
          style={{
            left: left - ingredientWidth * 0.2,
            top: `calc(${top - Math.max(0, hands.ingredients.length - 1) * stackStep - ingredientHeight / 4 + 3 * scale}px + var(--cookaloor-avatar-offset))`,
            width: ingredientWidth * 1.4,
            height: Math.max(4, 5 * scale)
          }}
        />
      )}
    </>
  );
}
