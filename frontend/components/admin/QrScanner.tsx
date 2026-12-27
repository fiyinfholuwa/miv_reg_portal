'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

type Detector = { detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]> };
type DetectorConstructor = new (options: { formats: string[] }) => Detector;

const SCAN_EVERY_MS = 160;
const SAME_CODE_COOLDOWN_MS = 3500;

/**
 * Camera QR scanner for the welcome desk and meal points. Uses the browser's
 * BarcodeDetector where it exists (Chrome, Android) and falls back to jsQR
 * everywhere else (iPhone Safari, Firefox). Calls `onDetect` once per code;
 * the same code is ignored for a few seconds so one pass isn't scanned twice.
 * `paused` stops decoding (e.g. while a check-in request is in flight).
 */
export default function QrScanner({ onDetect, paused = false, onClose }: { onDetect: (code: string) => void; paused?: boolean; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const last = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const pausedRef = useRef(paused);
  const onDetectRef = useRef(onDetect);
  const [error, setError] = useState('');
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [hit, setHit] = useState(false);

  pausedRef.current = paused;
  onDetectRef.current = onDetect;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer = 0;
    let stopped = false;

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError(window.isSecureContext ? 'This browser cannot use the camera. Use the code box instead.' : 'The camera only works on a secure (https) address.');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      } catch (cameraError) {
        const name = cameraError instanceof DOMException ? cameraError.name : '';
        setError(name === 'NotAllowedError' ? 'Camera access was blocked. Allow the camera for this site in your browser settings, then try again.' : name === 'NotFoundError' ? 'No camera was found on this device.' : 'Could not start the camera. Close other apps using it and try again.');
        return;
      }
      if (stopped || !video.current) { stream.getTracks().forEach((track) => track.stop()); return; }
      setError('');
      video.current.srcObject = stream;
      await video.current.play().catch(() => undefined);

      const Native = (window as unknown as { BarcodeDetector?: DetectorConstructor }).BarcodeDetector;
      const detector = Native ? new Native({ formats: ['qr_code'] }) : null;
      const jsQR = detector ? null : (await import('jsqr')).default;

      const tick = async () => {
        if (stopped) return;
        const element = video.current;
        if (!pausedRef.current && element && element.readyState >= 2 && element.videoWidth > 0) {
          let code = '';
          try {
            if (detector) {
              code = (await detector.detect(element))[0]?.rawValue ?? '';
            } else if (jsQR) {
              // Decode a centred square, scaled down: fast enough on phones.
              const side = Math.min(element.videoWidth, element.videoHeight);
              const size = Math.min(side, 640);
              const target = canvas.current ?? (canvas.current = document.createElement('canvas'));
              target.width = size; target.height = size;
              const context = target.getContext('2d', { willReadFrequently: true });
              if (context) {
                context.drawImage(element, (element.videoWidth - side) / 2, (element.videoHeight - side) / 2, side, side, 0, 0, size, size);
                code = jsQR(context.getImageData(0, 0, size, size).data, size, size, { inversionAttempts: 'dontInvert' })?.data ?? '';
              }
            }
          } catch { /* a bad frame; try the next one */ }

          code = code.trim();
          const now = Date.now();
          if (code && (code !== last.current.code || now - last.current.at > SAME_CODE_COOLDOWN_MS)) {
            last.current = { code, at: now };
            setHit(true);
            window.setTimeout(() => setHit(false), 450);
            navigator.vibrate?.(60);
            onDetectRef.current(code);
          }
        }
        timer = window.setTimeout(() => void tick(), SCAN_EVERY_MS);
      };
      void tick();
    };

    void start();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [facing]);

  return (
    <div className="grid gap-2">
      <div className={`relative overflow-hidden rounded-2xl bg-[#001428] transition ${hit ? 'ring-4 ring-[#2f7d4f]' : ''}`}>
        <video ref={video} playsInline muted className="aspect-square w-full object-cover sm:aspect-video" />
        {!error && <div className="pointer-events-none absolute inset-0 grid place-items-center"><div className={`aspect-square w-[62%] max-w-[300px] rounded-3xl border-4 ${paused ? 'border-white/30' : 'border-white/85'} shadow-[0_0_0_9999px_rgba(0,20,40,.35)]`} /></div>}
        {paused && !error && <span className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-[13px] font-semibold text-white">Checking…</span>}
        {error && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm font-semibold text-white">{error}</p>}
      </div>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground">Hold the delegate’s pass QR code inside the square.</span>
        <span className="flex gap-1.5">
          <Button type="button" onClick={() => setFacing((current) => current === 'environment' ? 'user' : 'environment')} variant="outline" size="sm">Flip camera</Button>
          <Button type="button" onClick={onClose} variant="ghost" size="sm" className="text-destructive hover:text-destructive">Close camera</Button>
        </span>
      </div>
    </div>
  );
}
