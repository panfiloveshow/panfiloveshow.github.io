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
    const flow = matchMedia('(max-width: 1024px), (pointer: coarse) and (hover: none)');
    const copy = shots.map(shot => shot.querySelector<HTMLElement>('.flight-copy')!);
    const worlds = frames.map(frame => frame.querySelector<HTMLElement>('.flight-world')!);
    const timelines = CSS.supports('animation-timeline: view()') &&
      CSS.supports('animation-range: exit-crossing -100% exit-crossing 100%');
    let manual: Animation[][] = [];
    let still = false;
    let native = false;
    let layoutWidth = 0;
    let finaleStart = Infinity;
    let footerStart = Infinity;
    let disposed = false;
    let raf = 0;
    let step = 1;
    let extra = 0;
    let lastY = -1;
    let layoutChanged = true;
    let mouseX = 0;
    let mouseY = 0;

    function measureFinale() {
      const { top, height } = last.getBoundingClientRect();
      finaleStart = top + window.scrollY;
      footerStart = finaleStart + height * .2;
    }

    // The first few pixels on a very short phone scroll the extra content into
    // reach before the transition starts. The anchors keep their real positions.
    function paint() {
      raf = 0;
      const y = Math.max(0, window.scrollY);
      if (lastY === y && !layoutChanged) return;
      layoutChanged = false;
      lastY = y;
      // No layout reads or frame-by-frame inline styles during a touch swipe.
      const hideNav = y < (native ? step * .34 : 16);
      if (header.hidden !== hideNav) header.hidden = hideNav;
      header.classList.toggle('on-content', y >= (shots.length - .05) * step && y < finaleStart - 2);
      header.classList.toggle('at-footer', y > footerStart);
      header.classList.toggle('on-sky', !native && y < step * .6);
      if (still) return;
      if (native) {
        const at = y / step;
        shots.forEach((shot, i) => {
          const d = at - i;
          shot.toggleAttribute('data-reading', d >= -.1 && d < (i === 0 ? .1 : .42));
          // Older WebKit has no scroll timeline. Seek the same paused CSS
          // animations directly without easing or a second animation loop.
          if (manual[i] && Math.abs(d) <= 1) {
            const time = (d + 1) * 500;
            for (const animation of manual[i]) animation.currentTime = time;
          }
        });
        return;
      }

      const current = Math.floor(y / step);
      const offset = y - current * step;
      const progress = Math.max(0, offset - extra) / (step - extra);
      const position = current + progress;
      const seam = 1.3 - clamp((progress - 0.14) / 0.72) * 1.6;
      const edge = seam * 100;
      const inFlight = position < shots.length;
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
      const width = window.innerWidth;
      const nextNative = flow.matches;
      const nextStill = reduced.matches || params.get('reducedMotion') === '1';
      const modeChanged = nextStill !== still || nextNative !== native;
      native = nextNative;
      still = nextStill;
      if (native) track.dataset.flow = timelines ? 'scroll' : 'manual';
      else delete track.dataset.flow;
      page.classList.toggle('still', still);
      // Only restore the old chapter on a real change of width. On phones
      // the address bar resizes the viewport throughout a momentum scroll.
      const rotated = width !== layoutWidth;
      layoutWidth = width;
      // Every chapter has the same CSS height. Keep subpixels at noninteger zoom.
      const nextStep = Math.max(1, track.getBoundingClientRect().height / shots.length);
      // WebKit keeps the old pixel offset on rotation. Preserve the chapter
      // and progress instead, without moving the reader in the product sections.
      if ((!native || rotated) && lastY > 0 && lastY < shots.length * step && Math.abs(nextStep - step) > 1) {
        const top = lastY / step * nextStep;
        if (Math.abs(window.scrollY - top) > 1) window.scrollTo({ top, behavior: 'instant' });
      }
      step = nextStep;
      extra = Math.max(0, step - Math.max(innerHeight, 1));
      layoutChanged = true;
      resetPointer();
      if ((native || still) && modeChanged) {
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
      if (modeChanged) {
        manual = native && !still && !timelines
          ? shots.map(shot => shot.getAnimations({ subtree: true }).filter(a => a.playState === 'paused'))
          : [];
      }
      schedule();
    }

    // Chromium may already have anchored the page at the new scroll offset
    // before the next frame. Update the step before handling that scroll.
    function checkWidth() {
      if (window.innerWidth !== layoutWidth) resize();
    }

    let pointerFrame = 0;
    function pointer(event: PointerEvent) {
      if (native || still || !fine.matches || screenshot || event.pointerType === 'touch' || lastY >= step * shots.length) return;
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

    track.setAttribute('data-running', screenshot ? 'screenshot' : '');
    resize();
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
    // Measure width and height together. Safari can deliver a resize event
    // and a ResizeObserver notification in either order on device rotation.
    const layout = new ResizeObserver(entries => {
      if (entries.some(entry => entry.target === track)) resize();
      measureFinale();
      layoutChanged = true;
      schedule();
    });
    layout.observe(track);
    layout.observe(page);
    flow.addEventListener('change', resize);
    window.addEventListener('resize', checkWidth);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('pointermove', pointer, { passive: true });
    document.documentElement.addEventListener('pointerleave', resetPointer);
    track.addEventListener('focusin', focus);
    reduced.addEventListener('change', resize);

    // Watch the real anchors, not the sticky pictures. Keep the next scene
    // decoded before its edge reaches the viewport, including on fast flicks.
    function warm(shot: Element) {
      shot.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach(img => {
        img.loading = 'eager';
        void img.decode().catch(() => {});
      });
    }
    const preload = new IntersectionObserver(entries => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        warm(target);
        preload.unobserve(target);
      }
    }, { rootMargin: `${Math.round(step * .8)}px 0px` });
    shots.slice(1).forEach(shot => preload.observe(shot));
    if (native && !screenshot) {
      void Promise.all(Array.from(shots[0].querySelectorAll('img'), waitForImage)).then(() => {
        if (!disposed && native) shots.slice(1).forEach(warm);
      });
    }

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
      track.removeAttribute('data-flow');
      layout.disconnect();
      flow.removeEventListener('change', resize);
      window.removeEventListener('resize', checkWidth);
      cancelAnimationFrame(raf);
      preload.disconnect();
      resetPointer();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('pointermove', pointer);
      document.documentElement.removeEventListener('pointerleave', resetPointer);
      track.removeEventListener('focusin', focus);
      reduced.removeEventListener('change', resize);
      if (screenshot) document.body.removeAttribute('id');
    };
  }, [ref]);
}
