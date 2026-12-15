import type { ReactNode } from 'react';

const landscape = [960, 1920, 3840];
const subject = [640, 1440];
const parachute = [192, 480];
const layers = {
  sky: landscape, alps: landscape, valley: landscape, dawn: landscape, airfield: landscape,
  plane: [800, 1440, 2400], wb: parachute, ozon: parachute, market: parachute,
  profit: subject, van: subject, assistant: subject,
  departure: [320, 640],
};

type Layer = keyof typeof layers;

// The section owns its anchor in normal document flow. On touch screens
// the window clips a sticky layer shared by the artwork and its controls.
export function FlightShot({ id, className, children }: { id: string; className: string; children: ReactNode }) {
  return (
    <section id={id} className={`flight-shot ${className}`} aria-labelledby={id + '-heading'}>
      <div className="flight-window">
        <div className="flight-rail">
          <div className="flight-layer">{children}</div>
        </div>
      </div>
    </section>
  );
}

export function FlightArt({ name, sizes, className = '', priority = false, lazy = false }: {
  name: Layer;
  sizes: string;
  className?: string;
  priority?: boolean;
  lazy?: boolean;
}) {
  const widths = layers[name];
  const file = (w: number) => `/assets/flight/${name}-${w}.webp`;
  const image = (
    <img
      alt="" aria-hidden="true" draggable="false"
      className={`flight-art art-${name} ${className}`}
      src={file(widths[0])}
      srcSet={widths.map(w => `${file(w)} ${w}w`).join(', ')}
      sizes={sizes}
      fetchPriority={priority ? 'high' : 'low'}
      loading={lazy ? 'lazy' : 'eager'}
    />
  );
  // High-density phones otherwise decode a 1440px texture even for a
  // 300px cutout. The small source still supplies about two pixels per CSS px.
  if (widths === subject || widths === parachute) {
    return (
      <picture>
        <source media="(max-width: 480px), (max-height: 480px) and (pointer: coarse)" srcSet={file(widths[0])} />
        {image}
      </picture>
    );
  }
  if (widths !== landscape && name !== 'plane') return image;
  return (
    <picture>
      {(name === 'sky' || name === 'valley') && (
        <source media="(max-aspect-ratio: 3/4)" srcSet={`/assets/flight/${name}-portrait.webp`} />
      )}
      <source media="(max-height: 540px) and (pointer: coarse)" srcSet={file(widths[1])} />
      {image}
    </picture>
  );
}
