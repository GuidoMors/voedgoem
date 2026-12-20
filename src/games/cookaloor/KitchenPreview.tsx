import { memo } from "react";
import { isBlockingTile } from "./depth";
import { tileImage } from "./tiles";

// The chosen kitchen, drawn from the same tiles as the game. It slides up and down to show the whole map.
export const KitchenPreview = memo(function KitchenPreview({ grid, name }: { grid: string[][]; name: string }) {
  const width = grid[0]?.length ?? 0;
  return (
    <div className="ck-preview">
      {width > 0 && <div className="ck-preview-map" role="img" aria-label={`Map of ${name}`} style={{
        aspectRatio: `${width} / ${grid.length + 1 / 3}`,
        gridTemplateColumns: `repeat(${width}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${grid.length}, minmax(0, 3fr)) minmax(0, 1fr)`
      }}>
        {grid.map((row, y) => row.map((tile, x) => {
          const image = tileImage(tile);
          const blocking = isBlockingTile(tile);
          return <div className="cookaloor-cell" key={`${x}-${y}`} style={{ zIndex: blocking ? y + 1 : 0 }}>
            {tile === "floorblack" && <div className="cookaloor-black-floor" />}
            {image && <img className={blocking ? "cookaloor-blocking-tile" : "cookaloor-floor-tile"} src={image} alt="" />}
          </div>;
        }))}
      </div>}
      <strong className="ck-preview-name">{name}</strong>
    </div>
  );
});
