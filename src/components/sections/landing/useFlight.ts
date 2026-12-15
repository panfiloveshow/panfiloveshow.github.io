import { useLayoutEffect, type RefObject } from 'react';
import { nextFlightY } from './flightMotion';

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
    const worlds = shots.map(shot => shot.querySelector<HTMLElement>('.flight-world')!);
    const exhaust = track.querySelector<HTMLImageElement>('.turbine img')!;
    const header = page.querySelector<HTMLElement>('.flight-nav')!;
    const last = document.getElementById('cta')!;
    const params = new URLSearchParams(location.search);
    const screenshot = params.get('screenshot') === '1';
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const fine = matchMedia('(pointer: fine) and (hover: hover)');
    const flow = matchMedia('(max-width: 1024px), (pointer: coarse) and (hover: none)');
    const smoothTouch = !screenshot && matchMedia('(pointer: coarse)').matches;
    // Keep one clock for the whole gesture. Switching between a live view
    // timeline and a paused animation can show two different scroll offsets.
    const timelines = !smoothTouch && CSS.supports('animation-timeline: view()') &&
      CSS.supports('animation-range: exit-crossing -100% exit-crossing 100%');
    // On desktop only the points where controls or the active pair change require JS.
    // A positive bottom margin lets us observe the top edge alone.
    const scrollEnd = Reflect.has(window, 'onscrollend');
    const readAhead = .4;
    const prepareAhead = .18;
    const retire = .97;
    const skyEnd = .45;
    const contentStart = .95;
    const footerOffset = .2;
    const exits = shots.map((_, i) => i === 0 ? .21 : i === shots.length - 1 ? .09 : .28);
    let boundaries: IntersectionObserver | undefined;
    const manual: ({ animations: Animation[]; time: number } | undefined)[] = [];
    let still = false;
    let compact = false;
    let layoutWidth = 0;
    let finaleStart = Infinity;
    let footerStart = Infinity;
    let disposed = false;
    let step = 1;
    let navStart = 0;
    let onContent = false;
    let atFooter = false;
    let onSky = false;
    const isReading = (distance: number, i: number) => distance > -readAhead && distance <= exits[i];
    const isFar = (distance: number) => distance <= -1 - prepareAhead || distance > retire;
    let lastY = -1;
    let layoutChanged = true;
    let pointerOffset = '';
    let pointerFrame = 0;
    let flightFrame = 0;
    let lastFrame = 0;
    let sampledY = 0;
    let flightY = 0;

    function resetFlight(y: number) {
      cancelAnimationFrame(flightFrame);
      lastFrame = flightFrame = 0;
      flightY = sampledY = y;
      renderFlight();
    }

    function renderFlight() {
      if (still) return;
      shots.forEach((shot, i) => {
        if (isFar(lastY / step - i)) return;
        // Hidden scenes release their CSS animations. Rebind on re-entry.
        let clock = manual[i];
        if (!clock) {
          const animations = shot.getAnimations({ subtree: true }).filter(a => a.playState === 'paused');
          // WebKit can mount the scene before its stylesheet is applied.
          // Leave the slot empty so the next layout can bind the animations.
          if (!animations.length) return;
          clock = { animations, time: -1 };
          manual[i] = clock;
        }
        const time = clamp((flightY / step - i + 1) / 2) * 1000;
        if (time === clock.time) return;
        clock.time = time;
        for (const animation of clock.animations) animation.currentTime = time;
      });
    }

    function advanceFlight(now: number) {
      // Momentum scrolling can update the offset before its scroll event.
      if (Math.max(0, window.scrollY) !== lastY) paint();
      if (!flightFrame) return;
      const elapsed = lastFrame ? now - lastFrame : 1000 / 60;
      flightY = nextFlightY(flightY, sampledY, lastY, step, elapsed);
      sampledY = lastY;
      renderFlight();
      const moving = flightY !== lastY;
      lastFrame = moving ? now : 0;
      flightFrame = moving ? requestAnimationFrame(advanceFlight) : 0;
    }

    function measureFinale() {
      const { top, height } = last.getBoundingClientRect();
      finaleStart = top + window.scrollY;
      footerStart = finaleStart + height * footerOffset;
    }

    function paint() {
      const y = Math.max(0, window.scrollY);
      const previous = lastY;
      const changed = layoutChanged;
      layoutChanged = false;
      lastY = y;
      // On older WebKit, touch the DOM only when a control changes state.
      const at = y / step;
      const previousAt = previous / step;
      const content = shots.length - 1 + contentStart;
      const hideNav = at <= navStart;
      if (header.hidden !== hideNav) header.hidden = hideNav;
      const contentVisible = at > content && y < finaleStart - 2;
      if (contentVisible !== onContent) {
        onContent = contentVisible;
        header.classList.toggle('on-content', onContent);
      }
      if ((y > footerStart) !== atFooter) {
        atFooter = y > footerStart;
        header.classList.toggle('at-footer', atFooter);
      }
      if ((at <= skyEnd) !== onSky) {
        onSky = at <= skyEnd;
        header.classList.toggle('on-sky', onSky);
      }
      if (still || (!changed && (previous === y || Math.min(previous, y) >= step * shots.length))) return;
      shots.forEach((shot, i) => {
        const d = at - i;
        const was = previousAt - i;
        const reading = isReading(d, i);
        if (changed || reading !== isReading(was, i)) {
          shot.toggleAttribute('data-reading', reading);
        }
        // Never create a new scene on the first pixel of a swipe.
        const far = isFar(d);
        if (changed || far !== isFar(was)) {
          shot.toggleAttribute('data-far', far);
          if (far) manual[i] = undefined;
        }
      });
      if (timelines) return;
      if (smoothTouch && !changed && Math.abs(y - previous) < step && at < shots.length) {
        if (!flightFrame) flightFrame = requestAnimationFrame(advanceFlight);
      } else {
        resetFlight(y);
      }
    }

    function observeBoundaries() {
      boundaries?.disconnect();
      if (!timelines && !still) return;
      const positions = [0, navStart, skyEnd, contentStart, footerOffset, ...exits,
        1 - readAhead, 1 - prepareAhead, retire];
      boundaries = new IntersectionObserver(paint, {
        rootMargin: `0px 0px ${Math.ceil(step * 2)}px 0px`,
        threshold: positions.map(pos => 1 - pos),
      });
      for (const shot of shots) boundaries.observe(shot);
      boundaries.observe(last);
    }

    function resize() {
      const width = window.innerWidth;
      const nextCompact = flow.matches;
      const nextStill = reduced.matches || params.get('reducedMotion') === '1';
      const modeChanged = !track.hasAttribute('data-flow') || nextStill !== still;
      compact = nextCompact;
      still = nextStill;
      if (modeChanged) {
        track.dataset.flow = timelines ? 'scroll' : 'manual';
        // The original strip supplies a still first frame. Let the browser
        // decode the small animated image only when motion is enabled.
        if (still || screenshot) exhaust.removeAttribute('srcset');
        else exhaust.srcset = exhaust.dataset.loop!;
      }
      page.classList.toggle('still', still);
      // Only restore the old chapter on a real change of width. On phones
      // the address bar resizes the viewport throughout a momentum scroll.
      const rotated = width !== layoutWidth;
      const position = timelines && layoutWidth > 0 && !scrollEnd ? window.scrollY : lastY;
      layoutWidth = width;
      // Every chapter has the same CSS height. Keep subpixels at noninteger zoom.
      const nextStep = Math.max(1, track.getBoundingClientRect().height / shots.length);
      // WebKit keeps the old pixel offset on rotation. Preserve the chapter
      // and progress instead, without moving the reader in the product sections.
      if ((!compact || rotated) && position > 0 && position < shots.length * step && Math.abs(nextStep - step) > 1) {
        const top = position / step * nextStep;
        if (Math.abs(window.scrollY - top) > 1) window.scrollTo({ top, behavior: 'instant' });
      }
      const nextNavStart = compact ? .27 : 16 / nextStep;
      const updateObserver = nextStep !== step || nextNavStart !== navStart;
      step = nextStep;
      navStart = nextNavStart;
      if (modeChanged || updateObserver) observeBoundaries();
      layoutChanged = modeChanged || rotated || updateObserver;
      resetPointer();
      if (modeChanged) {
        cancelAnimationFrame(flightFrame);
        lastFrame = flightFrame = 0;
        if (!timelines && !still) window.addEventListener('scroll', paint, { passive: true });
        else window.removeEventListener('scroll', paint);
        manual.length = 0;
      }
      paint();
    }

    // Chromium may already have anchored the page at the new scroll offset
    // before the next frame. Update the step before handling that scroll.
    function checkWidth() {
      if (window.innerWidth !== layoutWidth) resize();
    }

    // Touch never needs a cursor listener. Write to the small foreground
    // groups directly, without invalidating inherited styles across the track.
    function pointer(event: PointerEvent) {
      if (compact || still || screenshot || event.pointerType === 'touch' || lastY >= step * shots.length) return;
      const x = 18 * (event.clientX / innerWidth - .5);
      const y = 12 * (event.clientY / innerHeight - .5);
      pointerOffset = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
      if (pointerFrame) return;
      pointerFrame = requestAnimationFrame(() => {
        pointerFrame = 0;
        for (const world of worlds) world.style.translate = pointerOffset;
      });
    }

    function resetPointer() {
      cancelAnimationFrame(pointerFrame);
      pointerFrame = 0;
      if (!pointerOffset) return;
      pointerOffset = '';
      for (const world of worlds) world.style.removeProperty('translate');
    }

    function bindPointer() {
      resetPointer();
      if (fine.matches) window.addEventListener('pointermove', pointer, { passive: true });
      else window.removeEventListener('pointermove', pointer);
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
    paint();
    // Measure width and height together. Safari can deliver a resize event
    // and a ResizeObserver notification in either order on device rotation.
    const layout = new ResizeObserver(entries => {
      if (entries.some(entry => entry.target === track)) resize();
      measureFinale();
      // A change below the flight (e.g. the demo mounting) only moves the
      // footer. It must not rewind or fast-forward the current gesture.
      paint();
    });
    layout.observe(track);
    layout.observe(page);
    flow.addEventListener('change', resize);
    window.addEventListener('resize', checkWidth);
    // Record the exact resting point. Some browsers re-anchor to the new
    // viewport before resize, so reading scrollY during rotation is too late.
    window.addEventListener('scrollend', paint, { passive: true });
    bindPointer();
    fine.addEventListener('change', bindPointer);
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
    warm(shots[0]);
    const preload = new IntersectionObserver(entries => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        warm(target);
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
      track.removeAttribute('data-flow');
      layout.disconnect();
      boundaries?.disconnect();
      flow.removeEventListener('change', resize);
      window.removeEventListener('resize', checkWidth);
      window.removeEventListener('scrollend', paint);
      preload.disconnect();
      cancelAnimationFrame(flightFrame);
      resetPointer();
      window.removeEventListener('scroll', paint);
      fine.removeEventListener('change', bindPointer);
      window.removeEventListener('pointermove', pointer);
      document.documentElement.removeEventListener('pointerleave', resetPointer);
      track.removeEventListener('focusin', focus);
      reduced.removeEventListener('change', resize);
      if (screenshot) document.body.removeAttribute('id');
    };
  }, [ref]);
}
