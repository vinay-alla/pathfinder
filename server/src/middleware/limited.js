// Keeps a crowd from freezing the site. Costly requests take turns: a few run, some wait, and the
// rest are told to come back in a moment instead of piling up until everything times out.
const later = 2; // seconds

/**
 * @param at how many run at once
 * @param waiting how many may queue
 * @param forMs how long one may queue
 */
export function limited({ at = 2, waiting = 20, forMs = 8000 } = {}) {
  let running = 0;
  const queue = [];
  const next = () => {
    while (running < at && queue.length) queue.shift()();
  };
  const busy = (res) => {
    res.locals.busy = true; // expected under load, so it's logged as a warning (services/log.js)
    res
      .status(503)
      .set("Retry-After", String(later))
      .json({ busy: true, error: "The server is busy right now. Please try again in a moment." });
  };

  return (req, res, proceed) => {
    // They left while an earlier step was busy. Their "close" has already been, so a place given now
    // would never be handed back.
    if (res.destroyed) return;
    const start = () => {
      running++;
      let done = false;
      res.once("close", () => {
        if (done) return;
        done = true;
        running--;
        next();
      });
      proceed();
    };
    if (running < at && !queue.length) return start();
    if (queue.length >= waiting) return busy(res);
    const leave = () => {
      clearTimeout(timer);
      res.off("close", left);
      const i = queue.indexOf(turn);
      if (i >= 0) queue.splice(i, 1);
    };
    const turn = () => {
      leave();
      start();
    };
    const left = () => leave(); // they gave up waiting
    const timer = setTimeout(() => {
      leave();
      busy(res);
    }, forMs);
    res.once("close", left);
    queue.push(turn);
  };
}

// How long someone waits is what matters: a fast server clears a long queue in a moment, so the length
// only guards against a flood.
//
// Everything that sorts or adds up long lists shares one queue; password checks, which are slow on
// purpose, have their own so that a crowd on Jobs doesn't keep others from signing in
export const listTurn = limited({ at: 2, waiting: 200, forMs: 8000 });
export const passwordTurn = limited({ at: 2, waiting: 100, forMs: 10_000 });
