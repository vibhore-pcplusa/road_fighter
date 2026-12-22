// Single Race timings (no imports, so any module can use them without circular imports).
export const COUNTDOWN_NUM_FRAMES = 120; // each of 3, 2, 1 lasts 2 seconds
export const COUNTDOWN_GO = 90;          // GO! is shown for this many frames; the car is released as it starts
export const COUNTDOWN_FRAMES = 3 * COUNTDOWN_NUM_FRAMES + COUNTDOWN_GO;
