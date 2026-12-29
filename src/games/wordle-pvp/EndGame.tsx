import { useState } from "react";

/** End game in the Host controls menu. The menu unmounts it when it closes, so the question starts over. */
export function EndGame({ onEndGame }: { onEndGame: () => void }) {
  const [confirmEnd, setConfirmEnd] = useState(false);
  return <section className="wp-end-game">
    {confirmEnd
      ? <>
          <p>End the game for everyone?</p>
          <button type="button" className="wp-primary" onClick={onEndGame}>Yes, end game</button>
          <button type="button" onClick={() => setConfirmEnd(false)}>Cancel</button>
        </>
      : <button type="button" onClick={() => setConfirmEnd(true)}>End game</button>}
  </section>;
}
