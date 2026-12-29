import html2canvas from 'html2canvas';

export type ShareCardAspect = 'auto' | 'portrait' | 'square' | 'story';

/**
 * Deterministic share-card capture.
 *
 * The card is always rendered for export at one fixed design width
 * (600 CSS px -> 1080 px PNG), no matter the phone/desktop viewport,
 * scroll position, or devicePixelRatio. Previously the clone inherited
 * the on-screen responsive size (380px on mobile, 600px on desktop,
 * with md: font sizes) and was parked at top/left -9999px, so
 * html2canvas produced shifted/cropped, inconsistent images.
 */
/**
 * Adaptive card text size: short quotes stay prominent, long selected
 * text scales down so it never dominates or overflows the card.
 * Line breaks count extra because each one consumes a full line.
 */
export function adaptiveCardFontSize(
  text: string,
  max: number,
  min: number,
  aspect: ShareCardAspect = 'auto',
): number {
  const clean = (text || '').trim();
  const breaks = (clean.match(/\n/g) || []).length;
  // Ratio only affects how fast long text shrinks: taller cards hold
  // more characters. Short text stays at the same max size everywhere.
  const capacity = aspect === 'story' ? 1.7 : aspect === 'portrait' ? 1.3 : aspect === 'square' ? 0.9 : 1.1;
  const effective = (clean.length + breaks * 36) / capacity;
  const scale =
    effective <= 70 ? 1 :
    effective <= 140 ? 0.9 :
    effective <= 230 ? 0.8 :
    effective <= 350 ? 0.72 :
    effective <= 520 ? 0.72 :
    effective <= 800 ? 0.65 : 0.6;
  // Fit by estimated rendered lines too: poems have many short lines,
  // so character count alone underestimates their height.
  const estLines = clean.split('\n').reduce(
    (sum, line) => sum + Math.max(1, Math.ceil(line.length / 52)),
    0,
  );
  const capLines = aspect === 'story' ? 34 : aspect === 'portrait' ? 23 : aspect === 'square' ? 17 : 20;
  const lineScale = estLines > capLines ? capLines / estLines : 1;
  return Math.max(min, Math.round(max * scale * lineScale * 2) / 2);
}

const DESIGN_WIDTH = 600;
const EXPORT_WIDTH = 1080;

const fixedHeight = (aspect: ShareCardAspect): number | null => {
  switch (aspect) {
    case 'square': return DESIGN_WIDTH;
    case 'portrait': return (DESIGN_WIDTH * 5) / 4;
    case 'story': return (DESIGN_WIDTH * 16) / 9;
    default: return null; // auto: measured at the fixed design width
  }
};

export async function captureShareCard(
  element: HTMLElement,
  aspect: ShareCardAspect = 'auto',
): Promise<Blob | null> {
  const clone = element.cloneNode(true) as HTMLElement;
  const height = fixedHeight(aspect);

  clone.style.position = 'fixed';
  clone.style.left = '0';
  clone.style.top = '0';
  clone.style.margin = '0';
  clone.style.padding = '0';
  clone.style.zIndex = '-1';
  clone.style.pointerEvents = 'none';
  clone.style.transform = 'none';
  clone.style.width = `${DESIGN_WIDTH}px`;
  clone.style.height = height ? `${height}px` : 'auto';
  clone.style.overflow = 'hidden';
  clone.style.background = 'transparent';

  // The visible card inside the wrapper must fill the fixed design box
  // exactly, instead of its responsive preview width.
  const card = clone.firstElementChild as HTMLElement | null;
  if (card) {
    card.style.width = '100%';
    card.style.height = height ? '100%' : 'auto';
    card.style.minHeight = '0';
    card.style.margin = '0';
    card.style.transform = 'none';
  }

  // No transitions/animations mid-capture, one constant font.
  clone.querySelectorAll<HTMLElement>('*').forEach((node) => {
    node.style.transition = 'none';
    node.style.animation = 'none';
    const isArabic = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(node.textContent || '');
    node.style.fontFamily = isArabic
      ? "'Amiri', 'Noto Naskh Arabic', serif"
      : "'Inter', system-ui, -apple-system, sans-serif";
    if (isArabic) node.style.letterSpacing = '0';
  });

  // The site scales rem units by viewport (12px mobile / 18px desktop
  // root font), which made card spacing/text change per device.
  // Normalize the root to 16px only while capturing, then restore.
  const root = document.documentElement;
  const prevBase = root.style.getPropertyValue('--base-font-size');
  const prevFontSize = root.style.fontSize;
  root.style.setProperty('--base-font-size', '16px');
  root.style.fontSize = '16px';

  // html2canvas renders text ~7px lower than the browser beside
  // icons; lift marked text blocks in the capture clone only.
  clone.querySelectorAll<HTMLElement>('[data-share-align]').forEach((node) => {
    node.style.transform = 'translateY(-7px)';
  });

  document.body.appendChild(clone);
  try {
    // Wait for fonts and two frames so layout is final before capture.
    if (document.fonts?.ready) await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    // True auto-fit: shrink quote (then title) until the middle box
    // really fits between the preserved header and footer.
    const fitBox = clone.querySelector<HTMLElement>('[data-share-fit-box]');
    const fitText = clone.querySelector<HTMLElement>('[data-share-fit]');
    const fitTitle = clone.querySelector<HTMLElement>('[data-share-fit-title]');
    if (fitBox && !height) {
      fitBox.style.overflow = 'visible';
      fitBox.style.flex = 'none';
    }
    if (fitBox && fitText && height) {
      let size = parseFloat(getComputedStyle(fitText).fontSize) || 16;
      while (fitBox.scrollHeight > fitBox.clientHeight + 1 && size > 6) {
        size -= 0.5;
        fitText.style.fontSize = `${size}px`;
      }
      if (fitTitle) {
        let tSize = parseFloat(getComputedStyle(fitTitle).fontSize) || 28;
        while (fitBox.scrollHeight > fitBox.clientHeight + 1 && tSize > 16) {
          tSize -= 1;
          fitTitle.style.fontSize = `${tSize}px`;
        }
      }
    }

    const captureHeight = height ?? clone.getBoundingClientRect().height;

    const canvas = await html2canvas(clone, {
      scale: EXPORT_WIDTH / DESIGN_WIDTH,
      backgroundColor: null,
      useCORS: true,
      logging: false,
      width: DESIGN_WIDTH,
      height: captureHeight,
      x: 0,
      y: 0,
      scrollX: 0,
      scrollY: 0,
      // Fixed virtual viewport: md: breakpoints resolve the same way
      // on every device, so text never reflows between saves.
      windowWidth: 1024,
      windowHeight: Math.ceil(captureHeight) + 200,
    });

    return await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png', 1.0),
    );
  } catch (err) {
    console.error('Share card capture failed:', err);
    return null;
  } finally {
    clone.remove();
    if (prevBase) root.style.setProperty('--base-font-size', prevBase);
    else root.style.removeProperty('--base-font-size');
    root.style.fontSize = prevFontSize;
  }
}

const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/**
 * Save generated card(s). iOS Safari ignores <a download> for blob
 * images (it just opens them), so there we hand the file(s) to the
 * native share sheet, where "Save Image" saves to Photos. Multiple
 * carousel slides go in one share call because Safari blocks
 * sequential downloads.
 */
export async function saveCardImages(
  files: { blob: Blob; filename: string }[],
): Promise<'shared' | 'downloaded'> {
  const shareFiles = files.map(
    ({ blob, filename }) => new File([blob], filename, { type: 'image/png' }),
  );
  if (isIOS() && navigator.canShare?.({ files: shareFiles })) {
    await navigator.share({ files: shareFiles });
    return 'shared';
  }
  for (const { blob, filename } of files) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    if (files.length > 1) await new Promise((r) => setTimeout(r, 600));
  }
  return 'downloaded';
}
