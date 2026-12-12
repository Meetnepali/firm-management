/** Keyboard focus ring used on buttons, links and other clickable things across the app. */
export const focusRing = "focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none";

/** Text link in the primary colour (also for a <button> that reads as a link). Add the text size and weight at the call site. */
export const linkClass = `rounded text-primary hover:underline ${focusRing}`;
