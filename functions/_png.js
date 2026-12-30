import { initWasm, Resvg } from '@resvg/resvg-wasm';
import wasm from '@resvg/resvg-wasm/index_bg.wasm';
let ready;
async function ensure() {
  if (!ready) ready = (async () => {
    await initWasm(wasm);
    const font = await fetch('https://fonts.gstatic.com/s/inter/v13/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfAZ9hiA.woff2')
      .then(r => r.arrayBuffer()).catch(() => null);
    return font;
  })();
  return ready;
}
export async function svgToPng(svg) {
  const font = await ensure();
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: 1200 },
    font: font ? { fontBuffers: [new Uint8Array(font)], defaultFontFamily: 'Inter' } : { loadSystemFonts: false },
  });
  return resvg.render().asPng();
}
