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
    const worlds = shots.map(shot => shot.querySelector<HTMLElement>('.flight-world')!);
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
    let compact = false;
    let layoutWidth = 0;
    let finaleStart = Infinity;
    let footerStart = Infinity;
    let disposed = false;
    let step = 1;
    let lastY = -1;
    let layoutChanged = true;
    let pointerOffset = '';
    let pointerFrame = 0;

    function measureFinale() {
      const { top, height } = last.getBoundingClientRect();
      finaleStart = top + window.scrollY;
      footerStart = finaleStart + height * .2;
    }

    function paint() {
      const y = Math.max(0, window.scrollY);
      if (lastY === y && !layoutChanged) return;
      const previous = lastY;
      const changed = layoutChanged;
      layoutChanged = false;
      lastY = y;
      // Update visibility before the timeline is sampled on reverse swipes.
      // Use cached geometry so a scroll never needs to measure a section.
      const hideNav = y < (compact ? step * .27 : 16);
      if (header.hidden !== hideNav) header.hidden = hideNav;
      header.classList.toggle('on-content', y >= (shots.length - .05) * step && y < finaleStart - 2);
      header.classList.toggle('at-footer', y > footerStart);
      header.classList.toggle('on-sky', y < step * .45);
      if (still || (!changed && Math.min(previous, y) >= step * shots.length)) return;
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

    function resize() {
      const width = window.innerWidth;
      const nextCompact = flow.matches;
      const nextStill = reduced.matches || params.get('reducedMotion') === '1';
      const modeChanged = !track.hasAttribute('data-flow') || nextStill !== still;
      compact = nextCompact;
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
      if ((!compact || rotated) && lastY > 0 && lastY < shots.length * step && Math.abs(nextStep - step) > 1) {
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
      layoutChanged = true;
      paint();
    });
    layout.observe(track);
    layout.observe(page);
    flow.addEventListener('change', resize);
    window.addEventListener('resize', checkWidth);
    window.addEventListener('scroll', paint, { passive: true });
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
      flow.removeEventListener('change', resize);
      window.removeEventListener('resize', checkWidth);
      preload.disconnect();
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
