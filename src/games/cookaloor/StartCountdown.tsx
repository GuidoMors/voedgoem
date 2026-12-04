export function StartCountdown({ seconds }: { seconds: number }) {
  if (seconds <= 0) return null;
  const current = Math.min(3, Math.ceil(seconds / 1.5));
  return (
    <div className="cookaloor-start-countdown" role="status" aria-label="Game starting" aria-live="polite" aria-atomic="true">
      {[3, 2, 1].map(number => (
        <img key={number} src={`/cookaloor/effects/start/${number}.png`} alt={String(number)} hidden={number !== current} />
      ))}
    </div>
  );
}
