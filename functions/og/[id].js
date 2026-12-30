import { fetchPost, ogSvg } from '../_og.js';
export async function onRequestGet({ params }) {
  const post = await fetchPost(params.id).catch(() => null);
  const svg = ogSvg(post ?? { title: 'Khaliq Repository', excerpt: 'Digital Garden & Repository', category: 'Repository' });
  return new Response(svg, { headers: { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': 'public, max-age=86400' } });
}
