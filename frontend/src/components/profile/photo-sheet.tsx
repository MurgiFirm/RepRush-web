'use client';
/**
 * "Your photo": move and zoom the chosen picture inside the shape a face is
 * shown in, then send the 512 px cut of it.
 *
 * Load-bearing: the picture's own drag must not drag the sheet closed
 * (`data-nodrag`), and a failed upload keeps the sheet and the crop.
 */
import { useEffect, useState } from 'react';
import Cropper from 'react-easy-crop';
import { Button, Sheet } from '@/components/kit';
import { cropToDataUrl, type Area } from '@/lib/crop-image';

/** `src` is an object URL of a picture already known to open; null is closed. */
export function PhotoSheet({
  src, onClose, onUse,
}: {
  src: string | null;
  onClose: () => void;
  /** Rejects with the words to show when it could not be saved. */
  onUse: (dataUrl: string) => Promise<void>;
}) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');

  useEffect(() => {
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setArea(null);
    setWrong('');
  }, [src]);

  const use = async () => {
    if (!src || !area) return;
    setBusy(true);
    setWrong('');
    try {
      await onUse(await cropToDataUrl(src, area));
    } catch (e) {
      setWrong((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={!!src}
      onClose={onClose}
      title="Your photo"
      foot={<Button onPress={use} busy={busy} disabled={!area}>Use this photo</Button>}
    >
      <div className="flex flex-col gap-3">
        <div data-nodrag className="relative h-[min(320px,46dvh)] overflow-hidden rounded-card bg-ink">
          {src && (
            <Cropper
              image={src}
              crop={crop}
              zoom={zoom}
              aspect={1}
              showGrid={false}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={(_, pixels) => setArea(pixels)}
              // The corners `Avatar` draws, and a chalk ring to aim with.
              style={{ cropAreaStyle: { borderRadius: '32%', border: '5px solid #F7F3EA', color: 'rgba(13, 12, 17, 0.72)' } }}
            />
          )}
        </div>
        <p className="t-s text-center text-mute">Pinch to zoom. Drag to move.</p>
        <label className="t-s flex items-center gap-3 font-black">
          Zoom
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="h-11 min-w-0 flex-1 accent-[#FF3B5C]"
          />
        </label>
        {wrong && <p role="alert" className="t-s text-center text-rush-text">{wrong}</p>}
      </div>
    </Sheet>
  );
}
