import { useEffect, useState } from 'react';
import { tr } from '../../../lib/i18n';

// A QR code: on a printed document (SCANNING_PLAN.md step 4, a link into the app, lib/docLink.ts) and for the phone scanner
// (components/PhoneScanner.tsx). Drawn by ZXing's QR writer (@zxing/browser, MIT; the encoder is @zxing/library, Apache-2.0), loaded
// only when a QR is shown, so it stays out of the main bundle. While it is drawing, the box carries data-qr="pending" and the PDF
// waits for it (pdf.ts).
// Ben, 30 Nov 2026: "invert qr code in dark mode please" and "qr code should be an image I can copy or open in a new tab". So the QR
// is a real picture (a PNG behind a blob: URL; Chrome will not open a data: URL in a new tab): black modules on its own white square
// with the standard quiet zone (4 modules), whatever the page's colours, so a phone camera reads it in dark mode too; right-click Copy
// image and Open image in new tab work.

/** Pixels per module in the picture: large enough to stay sharp when copied or opened on its own. */
const SCALE = 12;

/** The QR as a PNG blob: black modules on white, the quiet zone kept. */
async function qrPng(text: string): Promise<Blob> {
  const { BrowserQRCodeSvgWriter } = await import('@zxing/browser');
  const svg = new BrowserQRCodeSvgWriter().write(text, 0, 0);
  const w = Number(svg.getAttribute('width') ?? '0');
  const h = Number(svg.getAttribute('height') ?? '0');
  if (!w || !h) throw new Error('QR code could not be drawn');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('width', String(w * SCALE));
  svg.setAttribute('height', String(h * SCALE));
  svg.setAttribute('shape-rendering', 'crispEdges');
  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bg.setAttribute('width', String(w));
  bg.setAttribute('height', String(h));
  bg.setAttribute('fill', '#ffffff');
  svg.insertBefore(bg, svg.firstChild);
  const svgUrl = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    await new Promise<void>((ok, fail) => {
      img.onload = () => ok();
      img.onerror = () => fail(new Error('QR code could not be drawn'));
      img.src = svgUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = w * SCALE;
    canvas.height = h * SCALE;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas is not available in this browser');
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('QR code could not be drawn'))), 'image/png'));
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

/** `openLink`: also an "Open QR in a new tab" link under it (not on printed documents). */
export function DocQr({ text, label, openLink = false }: { text: string; label: string; openLink?: boolean }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    let made: string | null = null;
    setUrl(null);
    qrPng(text)
      .then((blob) => {
        made = URL.createObjectURL(blob);
        if (live) setUrl(made);
        else URL.revokeObjectURL(made);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [text]);
  if (failed) return null;
  return (
    <figure className="print-app-qr" data-qr={url ? 'ready' : 'pending'}>
      <div className="print-app-qr-code">{url ? <img src={url} alt={label} draggable /> : null}</div>
      <figcaption>
        {label}
        {openLink && url ? (
          <>
            {' '}
            <a href={url} target="_blank" rel="noopener noreferrer" className="small">
              {tr('Open QR in a new tab')}
            </a>
          </>
        ) : null}
      </figcaption>
    </figure>
  );
}
