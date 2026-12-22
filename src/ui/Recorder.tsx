import { useEffect, useRef, useState, type ReactNode } from 'react';

const TYPES = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];

export function Recorder({ batting, onDone, onCancel, onNative, children }: {
  batting: boolean; onDone: (f: File) => void; onCancel: () => void; onNative: () => void; children: ReactNode;
}) {
  const limit = batting ? 90 : 20;
  const video = useRef<HTMLVideoElement>(null), stream = useRef<MediaStream | null>(null), rec = useRef<MediaRecorder | null>(null);
  const keep = useRef(true);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [state, setState] = useState<'opening' | 'ready' | 'counting' | 'recording' | 'blocked'>('opening');
  const [delay, setDelay] = useState(5), [left, setLeft] = useState(0), [fps, setFps] = useState<number | null>(null), [why, setWhy] = useState('');

  useEffect(() => {
    let live = true;
    setState('opening');
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('unsupported');
        const s = await navigator.mediaDevices.getUserMedia({
          audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 60 } },
        });
        if (!live) return s.getTracks().forEach((t) => t.stop());
        stream.current = s;
        setFps(Math.round(s.getVideoTracks()[0].getSettings().frameRate ?? 0) || null);
        if (video.current) { video.current.srcObject = s; await video.current.play().catch(() => {}); }
        setState('ready');
      } catch (e) {
        if (!live) return;
        const name = (e as Error).name;
        setWhy(name === 'NotAllowedError' ? 'Camera access is turned off for this site. Allow it in your browser settings, or use your camera app instead.'
          : name === 'NotFoundError' ? 'No camera was found on this device.' : 'This browser cannot record here. Use your camera app instead.');
        setState('blocked');
      }
    })();
    return () => { live = false; stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; };
  }, [facing]);

  useEffect(() => () => { keep.current = false; if (rec.current?.state === 'recording') rec.current.stop(); }, []);

  useEffect(() => {
    if (state !== 'counting' && state !== 'recording') return;
    if (left <= 0) { if (state === 'counting') begin(); else rec.current?.stop(); return; }
    const id = setTimeout(() => setLeft((x) => x - 1), 1000);
    return () => clearTimeout(id);
  });

  function begin() {
    const s = stream.current;
    if (!s) return;
    const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    const r = new MediaRecorder(s, { mimeType, videoBitsPerSecond: 12_000_000 });
    const parts: Blob[] = [];
    r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    r.onstop = () => {
      if (!keep.current) return;
      const type = (r.mimeType || 'video/mp4').split(';')[0];
      onDone(new File(parts, `Recording.${type.includes('mp4') ? 'mp4' : 'webm'}`, { type }));
    };
    rec.current = r;
    r.start();
    setLeft(limit); setState('recording');
  }

  return (
    <section className="recorder">
      {children}
      <h1>Record {batting ? 'your batting' : 'one ball'}</h1>
      {state === 'blocked' ? <p role="alert">{why}</p> : (
        <div className={`live ${facing === 'user' ? 'mirror' : ''}`}>
          <video ref={video} muted playsInline autoPlay />
          {state === 'counting' && <strong className="count" aria-live="assertive">{left}</strong>}
          {state === 'recording' && <span className="rec" role="status">Recording, {left} s left</span>}
        </div>
      )}
      <div className="actions">
        {state === 'ready' && <button onClick={() => { setLeft(delay); setState('counting'); }}>Start in {delay} seconds</button>}
        {state === 'counting' && <button className="second" onClick={() => setState('ready')}>Cancel countdown</button>}
        {state === 'recording' && <button onClick={() => rec.current?.stop()}>Stop and use this clip</button>}
        {(state === 'ready' || state === 'blocked') && <button className="second" onClick={onNative}>Use my camera app</button>}
        {state !== 'recording' && <button className="plain" onClick={onCancel}>Back</button>}
      </div>
      {state === 'ready' && (
        <div className="recopts">
          <label>Countdown
            <select value={delay} onChange={(e) => setDelay(+e.target.value)}>{[3, 5, 10, 20].map((d) => <option key={d} value={d}>{d} seconds</option>)}</select>
          </label>
          <button className="plain" onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')}>Switch camera</button>
          <p className="quiet">
            {fps && fps < 50 ? `This camera is recording at ${fps} frames per second here. Your camera app may offer 60 or more, which gives a clearer view of release.`
              : 'Rest the phone on something and keep the whole body in the picture.'}
          </p>
        </div>
      )}
    </section>
  );
}
