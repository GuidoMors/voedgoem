import type { CookaloorItem } from "./types";
import { ItemStack } from "./ItemStack";
import { ProcessingEffect } from "./ProcessingEffect";

export function GroundStack({ item, cell, blocking }: {
  item: CookaloorItem | Pick<CookaloorItem, "ingredients" | "tool">;
  cell: number;
  blocking: boolean;
}) {
  const scale = cell / 64;
  const centerY = cell * (0.5 + 1 / 3) - (blocking ? 21 : 0) * scale - 4 * scale;
  return (
    <>
      <div className="cookaloor-ground-stack" style={{ left: cell / 2 - 20 * scale, top: centerY - 21 * scale, width: 40 * scale, height: 42 * scale }}>
        <ItemStack hands={item} scale={scale} />
      </div>
      {"progressType" in item && <ProcessingEffect item={item} cell={cell} centerY={centerY} />}
    </>
  );
}
