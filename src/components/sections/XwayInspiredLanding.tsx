import { useEffect, useRef } from 'react';
import { CompactCookieBanner } from '@/components/shared/CompactCookieBanner';
import { CasesSection } from './landing/CasesSection';
import { DemoSection } from './landing/DemoSection';
import { FlightNav } from './landing/FlightNav';
import { FlightStory } from './landing/FlightStory';
import { HelpAndStartSection } from './landing/HelpAndStartSection';
import { HomeDirectAnswer } from './landing/HomeDirectAnswer';
import { PricingSection } from './landing/PricingSection';
import { VideoSection } from './landing/VideoSection';
import '@/styles/flight.css';

export function XwayInspiredLanding() {
  const overview = useRef<HTMLDialogElement>(null);

  function openOverview() {
    const dialog = overview.current;
    if (!dialog || dialog.open) return;
    const video = dialog.querySelector('video');
    if (video?.dataset.poster && !video.poster) video.poster = video.dataset.poster;
    dialog.showModal();
    void video?.play().catch(() => {
      // Native controls remain available if the browser blocks playback.
    });
  }

  useEffect(() => {
    const checkVideoLink = () => {
      if (location.hash === '#video') openOverview();
    };
    checkVideoLink();
    window.addEventListener('hashchange', checkVideoLink);
    return () => window.removeEventListener('hashchange', checkVideoLink);
  }, []);

  return (
    <main id="main-content" tabIndex={-1} className="flight outline-none">
      <FlightNav />
      <FlightStory onOverview={openOverview} />
      <div className="flight-content">
        <DemoSection onOverview={openOverview} />
        <HomeDirectAnswer />
        <CasesSection />
        <PricingSection />
        <HelpAndStartSection />
      </div>
      <VideoSection dialogRef={overview} />
      <CompactCookieBanner />
    </main>
  );
}
