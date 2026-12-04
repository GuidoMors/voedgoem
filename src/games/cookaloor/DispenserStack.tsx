export function DispenserStack({ charges, cell }: { charges: number; cell: number }) {
  const scale = cell / 64;
  const size = 54 * scale;
  return (
    <div
      className="cookaloor-dispenser-stack"
      role="img"
      aria-label={`${charges} dirty ${charges === 1 ? "plate" : "plates"} available`}
      style={{ left: (cell - size) / 2, top: cell / 3 - size / 3, width: size, height: size }}
    >
      {Array.from({ length: charges }, (_, index) => (
        <img
          key={index}
          className="cookaloor-stack-image"
          src="/cookaloor/tools/dirty_plate.png"
          alt=""
          style={{ left: 0, top: -index * 6 * scale, width: size, height: size, zIndex: index }}
        />
      ))}
    </div>
  );
}
