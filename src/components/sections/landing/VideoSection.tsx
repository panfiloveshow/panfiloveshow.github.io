import { useRef, type RefObject } from 'react';
import { ArrowRight, X } from 'lucide-react';

export function VideoSection({ dialogRef }: { dialogRef: RefObject<HTMLDialogElement | null> }) {
  const video = useRef<HTMLVideoElement>(null);
  const close = () => dialogRef.current?.close();

  return (
    <dialog ref={dialogRef} className="flight-dialog video-dialog" aria-labelledby="overview-heading"
      onClose={() => video.current?.pause()} onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <div className="dialog-body">
        <button type="button" className="dialog-close" aria-label="Закрыть обзор" onClick={close}><X /></button>
        <h2 id="overview-heading">Sellico за 25 секунд</h2>
        <video ref={video} controls playsInline preload="none" width={1920} height={1080}
          aria-label="Видеообзор Sellico, задачи и финансы" data-poster="/assets/video/sellico-overview-poster.jpg">
          <source src="/assets/video/sellico-overview.mp4" type="video/mp4" />
          <a href="/assets/video/sellico-overview.mp4">Скачать видеообзор Sellico (MP4)</a>
        </video>
        <div className="video-links">
          <a className="flight-button" href="#demo" onClick={close}>Смотреть интерфейс <ArrowRight aria-hidden="true" /></a>
          <a href="#pricing" onClick={close}>Тарифы</a>
        </div>
      </div>
    </dialog>
  );
}
