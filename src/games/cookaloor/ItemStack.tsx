import type { CookaloorPlayer } from "./types";

export function ItemStack({ hands, scale, held = false, panAngle = 0 }: {
  hands: Pick<CookaloorPlayer["hands"], "ingredients" | "tool">;
  scale: number;
  held?: boolean;
  panAngle?: number;
}) {
  const width = 40 * scale;
  const height = 42 * scale;
  const toolSize = 54 * scale;
  return (
    <>
      {hands.tool && (
        <img
          className="cookaloor-stack-image"
          src={`/cookaloor/tools/${hands.tool}.png`}
          alt=""
          style={{
            left: held ? -toolSize / 6 : (width - toolSize) / 2,
            top: held ? -toolSize / 13 : (height - toolSize) / 2,
            width: toolSize,
            height: toolSize,
            zIndex: 0,
            transform: hands.tool === "pan" ? `rotate(${panAngle}deg)` : undefined
          }}
        />
      )}
      {hands.ingredients.map((ingredient, index) => (
        <img
          key={`${ingredient}-${index}`}
          className="cookaloor-stack-image"
          src={`/cookaloor/ingredients/${ingredient}.png`}
          alt=""
          style={{ left: 0, top: -index * 6 * scale, width, height, zIndex: index + 1 }}
        />
      ))}
    </>
  );
}
