import { useLayoutEffect, type RefObject } from 'react';

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

function waitForImage(img: HTMLImageElement) {
  if (img.complete) return Promise.resolve();
  return new Promise<void>(resolve => {
    const done = () => {
      img.removeEventListener('load', done);
      img.removeEventListener('error', done);
      window.clearTimeout(timeout);
      resolve();
    };
    const timeout = window.setTimeout(done, 6000);
    img.addEventListener('load', done);
    img.addEventListener('error', done);
  });
}

export function useFlight(ref: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const track = ref.current!;
    const page = track.closest('main')!;
    const shots = Array.from(track.querySelectorAll<HTMLElement>('.flight-shot'));
    const frames = shots.map(shot => shot.querySelector<HTMLElement>('.flight-frame')!);
    const passage = track.querySelector<HTMLElement>('.flight-passage')!;
    const header = page.querySelector<HTMLElement>('.flight-nav')!;
    const last = document.getElementById('cta')!;
    const params = new URLSearchParams(location.search);
    const screenshot = params.get('screenshot') === '1';
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const fine = matchMedia('(pointer: fine) and (hover: hover)');
    const copy = shots.map(shot => shot.querySelector<HTMLElement>('.flight-copy')!);
    const worlds = frames.map(frame => frame.querySelector<HTMLElement>('.flight-world')!);
    let still = false;
    let disposed = false;
    let raf = 0;
    let step = 1;
    let extra = 0;
    let lastY = -1;
    let mouseX = 0;
    let mouseY = 0;

    // The first few pixels on a very short phone scroll the extra content into
    // reach before the transition starts. The anchors keep their real positions.
    function paint() {
      raf = 0;
      const y = Math.max(0, window.scrollY);
      if (lastY === y) return;
      lastY = y;
      const current = Math.floor(y / step);
      const offset = y - current * step;
      const progress = Math.max(0, offset - extra) / (step - extra);
      const position = current + progress;
      const seam = 1.3 - clamp((progress - 0.14) / 0.72) * 1.6;
      const edge = seam * 100;
      const inFlight = position < shots.length;
      const finale = position > shots.length - .05 && last.getBoundingClientRect();
      if (header.hidden !== (y < 16)) header.hidden = y < 16;
      header.classList.toggle('on-content', !!finale && finale.top > 2);
      header.classList.toggle('at-footer', !!finale && finale.top < -finale.height * .2);
      header.classList.toggle('on-sky', position < 0.6);
      if (still) return;
      const crossing = current < shots.length - 1 && edge < 125 && edge > -25;
      if (passage.hidden === crossing) passage.hidden = !crossing;
      if (crossing) passage.style.transform = `translate3d(-50%, calc(${edge}dvh - 50%), 0)`;
      if (!inFlight && frames.every(frame => frame.hidden)) return;
      shots.forEach((shot, i) => {
        const frame = frames[i];
        const d = position - i;
        const outgoing = i === current;
        const visible = inFlight && (outgoing && (edge > -8 || i === shots.length - 1) || i === current + 1 && edge < 108);
        if (frame.hidden !== !visible) frame.hidden = !visible;
        if (!visible) {
          if (shot.style.length) {
            shot.removeAttribute('style');
            copy[i].removeAttribute('style');
          }
          return;
        }
        // Slide a fixed feathered edge behind the cloud. Counter-translate the
        // scene inside it so the landscape stays put while it's revealed.
        const wipe = !outgoing && edge > -8 ? edge + 8 : 0;
        frame.classList.toggle('revealing', wipe > 0);
        frame.style.transform = wipe ? `translate3d(0,${wipe}dvh,0)` :
          extra && outgoing ? `translate3d(0,-${Math.min(offset, extra)}px,0)` : '';
        worlds[i].style.translate = wipe ? `0 -${wipe}dvh` : '';
        shot.style.setProperty('--d', d.toFixed(5));
        const opacity = clamp((0.33 - Math.abs(d)) / 0.11);
        copy[i].style.opacity = String(opacity);
        copy[i].style.pointerEvents = opacity > 0.6 ? 'auto' : 'none';
        if (i === 0) shot.style.setProperty('--title', String(clamp(1 - d * 3)));
      });
    }

    function schedule() {
      if (!raf) raf = requestAnimationFrame(paint);
    }

    function resize() {
      still = reduced.matches || params.get('reducedMotion') === '1';
      // Every chapter has the same CSS height. Keep subpixels at noninteger zoom.
      const nextStep = Math.max(1, track.getBoundingClientRect().height / shots.length);
      // WebKit keeps the old pixel offset on rotation. Preserve the chapter
      // and progress instead, without moving the reader in the product sections.
      if (lastY > 0 && lastY < shots.length * step && Math.abs(nextStep - step) > 1) {
        window.scrollTo({ top: lastY / step * nextStep, behavior: 'instant' });
      }
      step = nextStep;
      extra = Math.max(0, step - Math.max(innerHeight, 1));
      lastY = -1;
      page.classList.toggle('still', still);
      resetPointer();
      if (still) {
        shots.forEach((shot, i) => {
          shot.removeAttribute('style');
          copy[i].removeAttribute('style');
          frames[i].hidden = false;
          frames[i].classList.remove('revealing');
          frames[i].style.transform = '';
          worlds[i].style.translate = '';
        });
        passage.hidden = true;
      }
      schedule();
    }

    let pointerFrame = 0;
    function pointer(event: PointerEvent) {
      if (still || !fine.matches || screenshot || event.pointerType === 'touch' || lastY >= step * shots.length) return;
      mouseX = event.clientX / innerWidth - 0.5;
      mouseY = event.clientY / innerHeight - 0.5;
      if (pointerFrame) return;
      pointerFrame = requestAnimationFrame(() => {
        pointerFrame = 0;
        track.style.setProperty('--mx', mouseX.toFixed(4));
        track.style.setProperty('--my', mouseY.toFixed(4));
      });
    }

    function resetPointer() {
      cancelAnimationFrame(pointerFrame);
      pointerFrame = 0;
      track.style.removeProperty('--mx');
      track.style.removeProperty('--my');
    }

    function focus(event: FocusEvent) {
      if (still || !(event.target instanceof HTMLElement) || !event.target.matches(':focus-visible')) return;
      const shot = event.target.closest('.flight-shot');
      if (shot && Math.abs(shot.getBoundingClientRect().top) > 2) {
        shot.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    }

    resize();
    track.setAttribute('data-running', screenshot ? 'screenshot' : '');
    function seek() {
      if (!params.has('p')) return;
      const p = clamp(Number(params.get('p')));
      if (!Number.isFinite(p)) return;
      const stops = [...shots, last].map(shot => shot.getBoundingClientRect().top + window.scrollY);
      const progress = p * shots.length;
      const index = Math.min(Math.floor(progress), shots.length - 1);
      const top = stops[index] + (stops[index + 1] - stops[index]) * (progress - index);
      window.scrollTo({ top, behavior: 'instant' });
    }
    seek();
    cancelAnimationFrame(raf);
    paint();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', pointer, { passive: true });
    document.documentElement.addEventListener('pointerleave', resetPointer);
    track.addEventListener('focusin', focus);
    reduced.addEventListener('change', resize);

    // A fixed, hidden frame has no useful intersection. Watch its in-flow
    // section instead. Stay under one screen so opening the page preloads only
    // the next scene, even when the device has a high pixel density.
    const preload = new IntersectionObserver(entries => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        target.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach(img => {
          img.loading = 'eager';
          void img.decode().catch(() => {});
        });
        preload.unobserve(target);
      }
    }, { rootMargin: `${Math.round(step * .8)}px 0px` });
    shots.slice(1).forEach(shot => preload.observe(shot));

    async function prepareScreenshot() {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images, img => {
        img.loading = 'eager';
        return waitForImage(img);
      }));
      if (disposed) return;
      seek();
      for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
      if (!disposed) document.body.id = 'screenshot-ready';
    }
    if (screenshot) void prepareScreenshot();

    return () => {
      disposed = true;
      track.removeAttribute('data-running');
      cancelAnimationFrame(raf);
      preload.disconnect();
      resetPointer();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', pointer);
      document.documentElement.removeEventListener('pointerleave', resetPointer);
      track.removeEventListener('focusin', focus);
      reduced.removeEventListener('change', resize);
      if (screenshot) document.body.removeAttribute('id');
    };
  }, [ref]);
}
