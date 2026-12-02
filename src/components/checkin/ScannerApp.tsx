'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * The door scanner.
 *
 * Designed for a phone held one-handed in a queue, in the dark, on a
 * connection that comes and goes. Three decisions follow from that:
 *
 *  - The camera is the browser's own BarcodeDetector where it exists (Android
 *    Chrome, which is what door staff will be holding) and the typed short code
 *    everywhere else. No 400kB scanning library is downloaded over a beach
 *    connection to support a camera that may not be granted anyway.
 *  - Every scan is queued in localStorage with its own id before it is sent.
 *    If the network is gone it stays queued and is replayed later; because the
 *    server is idempotent on that id, replaying cannot admit anyone twice.
 *  - The result fills the screen in one colour and one sentence. A door
 *    supervisor should not have to read.
 */

type ScanResult = {
  result: 'ADMITTED' | 'SUPERVISOR_OVERRIDE' | 'DUPLICATE_BLOCKED' | 'OVER_ALLOWANCE_BLOCKED' | 'INVALID';
  label?: string;
  boothCode?: string | null;
  message?: string;
  guestsAdmitted?: number;
  remaining?: number;
  maxAdmissions?: number;
  orderReference?: string;
  canOverride?: boolean;
  replayed?: boolean;
};

type QueuedScan = {
  clientEventId: string;
  token?: string;
  shortCode?: string;
  guests: number;
  scannedAt: string;
  deviceLabel?: string;
  overrideReason?: string;
};

const QUEUE_KEY = 'abm.checkin.queue.v1';

function readQueue(): QueuedScan[] {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) ?? '[]') as QueuedScan[];
  } catch {
    return [];
  }
}

function writeQueue(queue: QueuedScan[]): void {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}

export function ScannerApp({ staffName, canOverride }: { staffName: string; canOverride: boolean }) {
  const [code, setCode] = useState('');
  const [guests, setGuests] = useState(1);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [queued, setQueued] = useState(0);
  const [online, setOnline] = useState(true);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [stats, setStats] = useState<{ insideCount: number; expected: number } | null>(null);
  const [pendingOverride, setPendingOverride] = useState<QueuedScan | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastScanned = useRef<{ value: string; at: number } | null>(null);

  const send = useCallback(async (scan: QueuedScan): Promise<ScanResult | null> => {
    const response = await fetch('/api/checkin/scan', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(scan),
    });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        return { result: 'INVALID', message: 'Your session has expired. Sign in again.' };
      }
      throw new Error(`The door service returned ${response.status}.`);
    }
    return (await response.json()) as ScanResult;
  }, []);

  const flush = useCallback(async () => {
    const queue = readQueue();
    if (queue.length === 0) {
      setQueued(0);
      return;
    }
    const remaining: QueuedScan[] = [];
    for (const scan of queue) {
      try {
        await send(scan);
      } catch {
        remaining.push(scan);
      }
    }
    writeQueue(remaining);
    setQueued(remaining.length);
  }, [send]);

  useEffect(() => {
    setQueued(readQueue().length);
    setOnline(navigator.onLine);
    const goOnline = () => {
      setOnline(true);
      void flush();
    };
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    const timer = setInterval(() => void flush(), 20_000);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
      clearInterval(timer);
    };
  }, [flush]);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await fetch('/api/checkin/stats', { cache: 'no-store' });
        if (response.ok) setStats((await response.json()) as { insideCount: number; expected: number });
      } catch {
        /* the board going stale is not worth an error */
      }
    };
    void load();
    const timer = setInterval(load, 30_000);
    return () => clearInterval(timer);
  }, [result]);

  const submit = useCallback(
    async (raw: string, guestCount: number, overrideReason?: string) => {
      const value = raw.trim();
      if (!value) return;

      const scan: QueuedScan = {
        clientEventId: crypto.randomUUID(),
        // A derived credential token starts ABM1.; anything else is typed.
        ...(value.startsWith('ABM1.') ? { token: value } : { shortCode: value.toUpperCase() }),
        guests: guestCount,
        scannedAt: new Date().toISOString(),
        deviceLabel: staffName,
        ...(overrideReason ? { overrideReason } : {}),
      };

      setBusy(true);
      try {
        const outcome = await send(scan);
        setResult(outcome);
        if (
          outcome &&
          (outcome.result === 'OVER_ALLOWANCE_BLOCKED' || outcome.result === 'DUPLICATE_BLOCKED') &&
          outcome.canOverride
        ) {
          setPendingOverride(scan);
        } else {
          setPendingOverride(null);
        }
        setCode('');
      } catch {
        // Offline, or the service is unreachable. Queue it and tell the truth:
        // this party has not been checked in yet.
        const queue = readQueue();
        queue.push(scan);
        writeQueue(queue);
        setQueued(queue.length);
        setResult({
          result: 'INVALID',
          message: 'No connection. The scan is queued and will be sent when the signal returns.',
        });
        setCode('');
      } finally {
        setBusy(false);
      }
    },
    [send, staffName],
  );

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraOn(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    const Detector = (window as unknown as { BarcodeDetector?: new (options: { formats: string[] }) => { detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
    if (!Detector) {
      setCameraError('This browser cannot read QR codes. Type the eight-character code instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraOn(true);

      const detector = new Detector({ formats: ['qr_code'] });
      const tick = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          const found = codes[0]?.rawValue;
          // The camera fires many times a second on the same code; one scan
          // per code per three seconds is what a queue actually needs.
          if (found && (lastScanned.current?.value !== found || Date.now() - (lastScanned.current?.at ?? 0) > 3000)) {
            lastScanned.current = { value: found, at: Date.now() };
            await submit(found, guests);
          }
        } catch {
          /* a frame that will not decode is normal */
        }
        if (streamRef.current) requestAnimationFrame(() => void tick());
      };
      void tick();
    } catch {
      setCameraError('The camera could not be opened. Type the eight-character code instead.');
    }
  }, [guests, submit]);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const tone =
    result?.result === 'ADMITTED'
      ? 'bg-ink text-white'
      : result?.result === 'SUPERVISOR_OVERRIDE'
        ? 'bg-accent text-ink'
        : result
          ? 'bg-[#b42318] text-white'
          : 'bg-surface text-ink';

  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-line">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between gap-4 px-4">
          <span className="text-sm font-bold uppercase tracking-tight">Door check-in</span>
          <span className="flex items-center gap-3 text-xs text-ink-muted">
            <span>{online ? 'Online' : 'Offline'}</span>
            {queued > 0 ? <span>{queued} queued</span> : null}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 py-6">
        {stats ? (
          <p className="mb-5 border border-line px-4 py-3 text-sm">
            <span className="font-bold tabular-nums">{stats.insideCount}</span>{' '}
            <span className="text-ink-muted">admitted of {stats.expected} expected</span>
          </p>
        ) : null}

        <div className={`flex min-h-[8rem] flex-col justify-center px-5 py-6 ${tone}`} role="status" aria-live="assertive">
          {result ? (
            <>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] opacity-80">
                {result.result.replace(/_/g, ' ').toLowerCase()}
                {result.replayed ? ' · already recorded' : ''}
              </p>
              {result.label ? <p className="mt-2 text-2xl font-bold">{result.label}</p> : null}
              {result.message ? <p className="mt-2 text-sm leading-relaxed">{result.message}</p> : null}
              {result.maxAdmissions ? (
                <p className="mt-2 text-xs opacity-80">
                  {result.remaining} of {result.maxAdmissions} admissions left
                  {result.orderReference ? ` · ${result.orderReference}` : ''}
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-ink-muted">Scan a QR code, or type the eight-character code.</p>
          )}
        </div>

        {pendingOverride && canOverride ? (
          <div className="mt-4 border border-accent p-4">
            <p className="text-sm font-semibold">Supervisor override</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
              Admitting beyond the allowance is recorded against your name with the reason you give.
            </p>
            <form
              className="mt-3 grid gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                const reason = String(new FormData(event.currentTarget).get('reason') ?? '');
                if (reason.trim().length < 4) return;
                const scan = pendingOverride;
                setPendingOverride(null);
                void submit(scan.token ?? scan.shortCode ?? '', scan.guests, reason);
              }}
            >
              <input name="reason" className="field" placeholder="Reason for the override" required minLength={4} />
              <div className="flex gap-2">
                <button className="btn btn-primary flex-1">Override and admit</button>
                <button type="button" className="btn btn-quiet" onClick={() => setPendingOverride(null)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        ) : null}

        <form
          className="mt-6 grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit(code, guests);
          }}
        >
          <div>
            <label className="field-label" htmlFor="ci-code">
              Credential
            </label>
            <input
              id="ci-code"
              className="field font-mono text-lg tracking-[0.2em]"
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder="ABCD1234"
              autoComplete="off"
              autoCapitalize="characters"
              inputMode="text"
            />
          </div>

          <div>
            <label className="field-label" htmlFor="ci-guests">
              Guests entering now
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                className="btn btn-quiet h-12 w-12 px-0"
                onClick={() => setGuests((value) => Math.max(1, value - 1))}
                aria-label="One fewer guest"
              >
                &minus;
              </button>
              <input
                id="ci-guests"
                className="field w-20 text-center text-lg"
                type="number"
                min={1}
                max={30}
                value={guests}
                onChange={(event) => setGuests(Math.max(1, Number(event.target.value) || 1))}
              />
              <button
                type="button"
                className="btn btn-quiet h-12 w-12 px-0"
                onClick={() => setGuests((value) => Math.min(30, value + 1))}
                aria-label="One more guest"
              >
                +
              </button>
            </div>
          </div>

          <button className="btn btn-primary h-14 text-base" disabled={busy || code.trim() === ''}>
            {busy ? 'Checking…' : 'Admit'}
          </button>
        </form>

        <div className="mt-8 border-t border-line pt-6">
          {cameraOn ? (
            <>
              <video ref={videoRef} className="w-full border border-line" muted playsInline />
              <button type="button" className="btn btn-quiet mt-3 w-full" onClick={stopCamera}>
                Stop the camera
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-secondary w-full" onClick={() => void startCamera()}>
              Use the camera
            </button>
          )}
          {cameraError ? <p className="mt-3 text-xs text-ink-muted">{cameraError}</p> : null}
        </div>

        {queued > 0 ? (
          <button type="button" className="btn btn-quiet mt-6 w-full" onClick={() => void flush()}>
            Send {queued} queued {queued === 1 ? 'scan' : 'scans'} now
          </button>
        ) : null}

        <p className="mt-8 text-xs leading-relaxed text-ink-muted">
          Signed in as {staffName}. {canOverride ? 'You may authorise overrides.' : 'Overrides need a supervisor.'}{' '}
          Every scan is recorded with your name and the time.
        </p>
      </main>
    </div>
  );
}
