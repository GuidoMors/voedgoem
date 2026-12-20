const TILE_IMAGES: Record<string, string> = {
  floor1: "floor_1.jpg", floorred: "floor_red_1.jpg", floorblue: "floor_blue_1.jpg", flooryellow: "floor_yellow_1.jpg",
  table1: "table_1.jpg", cuttingboard1: "cuttingboard_1.jpg", submitcounter1: "submitcounter_1.jpg",
  servingtray: "serving_tray.png", banbutton: "button.png",
  trash1: "trash_1.jpg", furnace1: "furnace_1.jpg", sink_bottom_1: "sink_bottom_1.jpg",
  sink_left_1: "sink_left_1.jpg", sink_right_1: "sink_right_1.jpg", sink_top_1: "sink_top_1.jpg"
};

export function tileImage(tile: string) {
  if (tile.includes("dispenser")) {
    if (tile === "platedispenser1") return "/cookaloor/tiles/dispenser_plate_1.jpg";
    const names = ["tomato", "potato", "cheese", "cabbage", "bun", "meat", "cucumber", "sausage"];
    const name = names.find(candidate => tile.startsWith(candidate));
    if (name) return `/cookaloor/tiles/dispenser_${name}_1.jpg`;
  }
  return TILE_IMAGES[tile] ? `/cookaloor/tiles/${TILE_IMAGES[tile]}` : null;
}
