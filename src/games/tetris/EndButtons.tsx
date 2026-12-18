// How the host leaves a game, both on the results screen and when stopping a running game.
export type AfterGame = "again" | "exit";

export function EndButtons({ onChoose, onCancel }: { onChoose: (next: AfterGame) => void; onCancel?: () => void }) {
  return (
    <>
      <div className="row tetris-end-buttons">
        <button type="button" className="primary" onClick={() => onChoose("again")}>Go again</button>
        <button type="button" onClick={() => onChoose("exit")}>Back to lobby</button>
        {onCancel && <button type="button" autoFocus onClick={onCancel}>Cancel</button>}
      </div>
      <p className="muted small">Go again: to the lobby, with everyone in the same place. Back to lobby: everyone becomes a spectator.</p>
    </>
  );
}
