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
  if (widths === subject) {
    return (
      <picture>
        <source media="(max-width: 480px)" srcSet={file(widths[0])} />
        {image}
      </picture>
    );
  }
  if (name !== 'sky' && name !== 'valley') return image;
  return (
    <picture>
      <source media="(max-aspect-ratio: 3/4)" srcSet={`/assets/flight/${name}-portrait.webp`} />
      {image}
    </picture>
  );
}
