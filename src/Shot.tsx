import { useEffect, useState } from "react";

/** Dónde está un mensaje dentro de su captura, en fracciones de la imagen. */
export type Spot = { shot: number; x: number; y: number; w: number; h: number };

/**
 * Muestra la captura, o el recorte de un mensaje, desde la memoria.
 * La dirección temporal se libera al cerrar: la imagen nunca se guarda.
 */
export function Shot({ image, spot }: { image: Blob; spot?: Spot }) {
  const [view, show] = useState<{ url: string; w: number; h: number }>();
  useEffect(() => {
    const url = URL.createObjectURL(image);
    const probe = new Image();
    probe.onload = () =>
      show({ url, w: probe.naturalWidth, h: probe.naturalHeight });
    probe.src = url;
    return () => {
      probe.onload = null;
      URL.revokeObjectURL(url);
    };
  }, [image]);
  if (!view) return null;
  const { url, w, h } = view;
  const around = w * 0.015;
  const x = spot ? Math.max(0, spot.x * w - around) : 0;
  const wide = spot ? Math.min(w - x, spot.w * w + around * 2) : w;
  // De un mensaje largo alcanza el final, que es donde está la hora.
  const high = spot
    ? Math.min(spot.h * h + around * 2, Math.max(wide * 0.45, w * 0.2))
    : h;
  const y = spot ? Math.max(0, (spot.y + spot.h) * h + around - high) : 0;
  return (
    <svg
      className={spot ? "crop" : "shot"}
      viewBox={[x, y, wide, high].join(" ")}
      role="img"
      aria-label={spot ? "Recorte de la captura" : "Captura"}
    >
      <image href={url} width={w} height={h} />
    </svg>
  );
}
