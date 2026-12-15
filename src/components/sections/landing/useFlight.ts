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
    const header = page.querySelector<HTMLElement>('.flight-nav')!;
    const last = document.getElementById('cta')!;
    const params = new URLSearchParams(location.search);
    const screenshot = params.get('screenshot') === '1';
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const fine = matchMedia('(pointer: fine) and (hover: hover)');
    const flow = matchMedia('(max-width: 1024px), (pointer: coarse) and (hover: none)');
    const timelines = CSS.supports('animation-timeline: view()') &&
      CSS.supports('animation-range: exit-crossing -100% exit-crossing 100%');
    let manual: { animations: Animation[]; time: number }[] = [];
    let still = false;
    let native = false;
    let layoutWidth = 0;
    let finaleStart = Infinity;
    let footerStart = Infinity;
    let disposed = false;
    let raf = 0;
    let step = 1;
    let lastY = -1;
    let layoutChanged = true;
    let mouseX = 0;
    let mouseY = 0;

    function measureFinale() {
      const { top, height } = last.getBoundingClientRect();
      finaleStart = top + window.scrollY;
      footerStart = finaleStart + height * .2;
    }

    function paint() {
      raf = 0;
      const y = Math.max(0, window.scrollY);
      if (lastY === y && !layoutChanged) return;
      layoutChanged = false;
      lastY = y;
      // No layout reads or frame-by-frame inline styles during a touch swipe.
      const hideNav = y < (native ? step * .27 : 16);
      if (header.hidden !== hideNav) header.hidden = hideNav;
      header.classList.toggle('on-content', y >= (shots.length - .05) * step && y < finaleStart - 2);
      header.classList.toggle('at-footer', y > footerStart);
      header.classList.toggle('on-sky', y < step * .62);
      if (still) return;
      const at = y / step;
      shots.forEach((shot, i) => {
        const d = at - i;
        const exit = i === 0 ? .21 : i === shots.length - 1 ? .09 : .28;
        shot.toggleAttribute('data-reading', d >= -.4 && d <= exit);
        // Only retire the pictures once a neighbouring landscape has covered
        // the entire frame. Links remain in the document's tab order.
        shot.toggleAttribute('data-far', Math.abs(d) > .97);
        const clock = manual[i];
        if (!clock) return;
        const time = clamp((d + 1) / 2) * 1000;
        if (time === clock.time) return;
        clock.time = time;
        for (const animation of clock.animations) animation.currentTime = time;
      });
    }

    function schedule() {
      if (!raf) raf = requestAnimationFrame(paint);
    }

    function scroll() {
      // A second frame request here would put the WebKit fallback one frame
      // behind the scroll event. The native timeline needs only UI updates.
      if (timelines || still) return schedule();
      if (raf) cancelAnimationFrame(raf);
      paint();
    }

    function resize() {
      const width = window.innerWidth;
      const nextNative = flow.matches;
      const nextStill = reduced.matches || params.get('reducedMotion') === '1';
      const modeChanged = !track.hasAttribute('data-flow') || nextStill !== still;
      native = nextNative;
      still = nextStill;
      if (modeChanged) track.dataset.flow = timelines ? 'scroll' : 'manual';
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
      layoutChanged = true;
      resetPointer();
      if (modeChanged) {
        manual = !still && !timelines
          ? shots.map(shot => ({
              animations: shot.getAnimations({ subtree: true }).filter(a => a.playState === 'paused'),
              time: -1,
            }))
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
    window.addEventListener('scroll', scroll, { passive: true });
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
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('pointermove', pointer);
      document.documentElement.removeEventListener('pointerleave', resetPointer);
      track.removeEventListener('focusin', focus);
      reduced.removeEventListener('change', resize);
      if (screenshot) document.body.removeAttribute('id');
    };
  }, [ref]);
}
