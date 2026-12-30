import { fetchPost, esc } from '../_og.js';
export async function onRequestGet({ request, params, next }) {
  const [res, post] = await Promise.all([next(), fetchPost(params.id).catch(() => null)]);
  if (!post) return res;
  const url = new URL(request.url);
  const img = `${url.origin}/og/${params.id}`;
  const title = `${post.title} | Khaliq Repository`;
  const desc = post.excerpt || 'Khaliq Repository — Digital Garden & Repository';
  let html = await res.text();
  const set = (re, val) => { html = html.replace(re, val); };
  set(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  set(/(<meta property="og:title" content=")[^"]*(")/, `$1${esc(title)}$2`);
  set(/(<meta property="og:description" content=")[^"]*(")/, `$1${esc(desc)}$2`);
  set(/(<meta property="og:image" content=")[^"]*(")/, `$1${img}$2`);
  set(/(<meta property="og:url" content=")[^"]*(")/, `$1${esc(url.href)}$2`);
  set(/(<meta name="twitter:title" content=")[^"]*(")/, `$1${esc(title)}$2`);
  set(/(<meta name="twitter:description" content=")[^"]*(")/, `$1${esc(desc)}$2`);
  set(/(<meta name="twitter:image" content=")[^"]*(")/, `$1${img}$2`);
  return new Response(html, res);
}
