import type { ReactNode } from 'react';

const landscape = [960, 1920, 3840];
const subject = [640, 1440];
const parachute = [192, 480];
const layers = {
  sky: landscape, alps: landscape, valley: landscape, dawn: landscape, airfield: landscape,
  plane: [800, 1440, 2160], wb: parachute, uzum: parachute, ozon: parachute, market: parachute,
  profit: subject, van: subject, assistant: subject,
  departure: [320, 640],
};

type Layer = keyof typeof layers;

// Reuse the prerendered selection while React attaches <picture>. Otherwise
// WebKit requests the same AVIF twice. The sources still handle resizing.
const coverPlane = typeof document !== 'undefined'
  ? document.querySelector<HTMLImageElement>('.art-plane .flight-hull')?.currentSrc
  : undefined;

// Separate the camera from the props so a change of landscape never cuts
// across the plane, the truck or the lettering. The section remains an anchor.
export function FlightShot({ id, className, scenery, children }: {
  id: string;
  className: string;
  scenery: 'sky' | 'alps' | 'valley' | 'dawn';
  children: ReactNode;
}) {
  const cover = scenery === 'sky';
  return (
    <section id={id} className={`flight-shot ${className}`} aria-labelledby={id + '-heading'}>
      <div className="flight-rail scenery" aria-hidden="true">
        <div className="flight-layer">
          <div className="flight-camera">
            <FlightArt name={scenery} className="landscape" sizes="100vw" priority={cover} lazy={!cover} />
          </div>
        </div>
      </div>
      <div className="flight-rail foreground">
        <div className="flight-layer">{children}</div>
      </div>
    </section>
  );
}

type ArtProps = {
  name: Layer;
  sizes: string;
  className?: string;
  priority?: boolean;
  lazy?: boolean;
};

export function FlightArt(props: ArtProps) {
  const { name, className = '' } = props;
  const art = `flight-art art-${name} ${className}`;
  if (name !== 'plane' && name !== 'assistant') return <FlightImage {...props} className={art} />;

  // Bank, hover and scroll move the whole assembly. Engine clocks run in
  // local coordinates, independent of the camera and the scroll timeline.
  return (
    <span className={art} aria-hidden="true">
      <FlightImage {...props} className="flight-hull" />
      {name === 'plane' ? (
        <>
          <span className="propeller propeller-far" />
          <span className="propeller propeller-near" />
        </>
      ) : (
        <span className="turbine">
          <img
            src="/assets/flight/exhaust.webp" data-loop="/assets/flight/exhaust-loop.webp"
            alt="" loading="lazy" fetchPriority="low" draggable="false"
          />
        </span>
      )}
    </span>
  );
}

function FlightImage({ name, sizes, className, priority = false, lazy = false }: ArtProps) {
  const widths = layers[name];
  const asset = name === 'plane' ? 'airframe' : name;
  const file = (w: number, format = 'webp') => `/assets/flight/${asset}-${w}.${format}`;
  const candidates = (format: string) => widths.map(w => `${file(w, format)} ${w}w`).join(', ');
  // The static cover starts fetching immediately. During the client render,
  // wait until <picture> is attached so WebKit does not fetch a desktop
  // fallback first. useFlight arms the cover before the first paint.
  const loading = lazy || typeof window !== 'undefined' ? 'lazy' : 'eager';
  const image = (
    <img
      alt="" aria-hidden="true" draggable="false"
      className={className}
      loading={loading}
      fetchPriority={priority ? 'high' : 'low'}
      sizes={sizes}
      srcSet={name === 'plane' && coverPlane?.endsWith('.avif') ? coverPlane : candidates('webp')}
      src={file(widths[0])}
    />
  );
  if (name === 'departure') return image;
  // Keep the phone texture limits identical for both formats.
  const small = widths === subject || widths === parachute;
  const media = small
    ? '(max-width: 480px), (max-height: 480px) and (pointer: coarse)'
    : '(max-height: 540px) and (pointer: coarse)';
  const fixedWidth = widths[small ? 0 : 1];
  const avif = name === 'plane' || name === 'profit';
  return (
    <picture>
      {(widths === landscape && name !== 'airfield') && (
        <source media="(max-aspect-ratio: 3/4)" srcSet={`/assets/flight/${name}-portrait.webp`} />
      )}
      {avif && <source type="image/avif" media={media} srcSet={file(fixedWidth, 'avif')} />}
      <source media={media} srcSet={file(fixedWidth)} />
      {avif && <source type="image/avif" sizes={sizes} srcSet={candidates('avif')} />}
      {image}
    </picture>
  );
}
