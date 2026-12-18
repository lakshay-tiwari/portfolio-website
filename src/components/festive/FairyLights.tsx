/**
 * A string of pixel fairy lights drooping along the top of the viewport.
 * Pure CSS (see styles/festive.css): the twinkle is a keyframe animation with
 * nth-child delays, static under prefers-reduced-motion. 24 bulbs on desktop,
 * the extras are hidden on narrow screens. Decorative only.
 */
const BULBS = 24;

export default function FairyLights() {
  return (
    <div className="festive-lights" aria-hidden="true">
      {Array.from({ length: BULBS }, (_, i) => (
        <span key={i} className="festive-light">
          <span className="festive-bulb" />
        </span>
      ))}
    </div>
  );
}
