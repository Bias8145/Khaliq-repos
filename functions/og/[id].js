import { fetchPost, ogSvg } from '../_og.js';
import { svgToPng } from '../_png.js';
export async function onRequestGet({ params }) {
  const post = params.id === 'home'
    ? { title: 'Bias Fajar Khaliq', excerpt: 'A digital archive of notes, research, and discussions. Bridging Engineering, Android System Architecture, and Philosophy.', category: 'Digital Garden', subcategory: 'Repository' }
    : await fetchPost(params.id).catch(() => null);
  const svg = ogSvg(post ?? { title: 'Khaliq Repository', excerpt: 'Digital Garden & Repository', category: 'Repository' });
  try {
    const png = await svgToPng(svg);
    return new Response(png, { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' } });
  } catch {
    return new Response(svg, { headers: { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
  }
}
