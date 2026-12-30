export const SUPABASE_URL = 'https://zsthvctcsnlrqazfwzma.supabase.co';
export const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpzdGh2Y3Rjc25scnFhemZ3em1hIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjcxMDE0NTcsImV4cCI6MjA4MjY3NzQ1N30.WWS9JzfFwW6NrCOwSpGNl5KuFqCmCJFISYOQQURp1eI';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export async function fetchPost(id) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/posts?id=eq.${encodeURIComponent(id)}&select=title,excerpt,category,subcategory&limit=1`,
    { headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${SUPABASE_ANON}` } });
  if (!r.ok) return null;
  const rows = await r.json();
  return rows?.[0] ?? null;
}
function wrap(text, max, lines) {
  const words = String(text ?? '').split(/\s+/).filter(Boolean);
  const out = []; let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max) { out.push(cur.trim()); cur = w; if (out.length === lines) break; }
    else cur += ' ' + w;
  }
  if (out.length < lines && cur.trim()) out.push(cur.trim());
  if (out.length === lines && words.join(' ').length > out.join(' ').length) out[lines-1] = out[lines-1].replace(/…?$/, '…');
  return out;
}
export function ogSvg({ title, excerpt, category, subcategory }) {
  const t = wrap(title, 26, 2), e = wrap(excerpt, 58, 2);
  const cat = [category, subcategory].filter(Boolean).join(' · ').toUpperCase() || 'KHALIQ REPOSITORY';
  const titleY = 300, lineH = 66;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" font-family="Inter, Arial, sans-serif">
<rect width="1200" height="630" fill="#141414"/>
<g><rect x="60" y="48" width="330" height="70" rx="35" fill="#1e1e1e" stroke="#2c2c2c"/>
<circle cx="99" cy="83" r="23" fill="#2a251c"/>
<g transform="translate(87,71)" fill="none" stroke="#C4B59D" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z"/><line x1="16" y1="8" x2="2" y2="22"/><line x1="17.5" y1="15" x2="9" y2="15"/></g>
<text x="138" y="92" font-size="23" font-weight="800" fill="#ffffff">Khaliq Repository</text></g>
<rect x="60" y="146" width="1080" height="300" rx="32" fill="#1a1a1a" stroke="#2a2a2a"/>
<text x="104" y="216" font-size="15" font-weight="700" letter-spacing="4" fill="#C4B59D">${esc(cat)}</text>
${t.map((l,i)=>`<text x="104" y="${titleY+i*lineH}" font-size="58" font-weight="800" fill="#ffffff">${esc(l)}</text>`).join('')}
${e.map((l,i)=>`<text x="104" y="${titleY+t.length*lineH+18+i*36}" font-size="24" fill="#a8a29a">${esc(l)}</text>`).join('')}
<g><circle cx="83" cy="534" r="23" fill="#C4B59D"/><text x="83" y="543" font-size="20" font-weight="800" fill="#1a1a1a" text-anchor="middle">B</text>
<text x="120" y="530" font-size="21" font-weight="700" fill="#ffffff">Bias Fajar Khaliq</text>
<text x="120" y="556" font-size="15" font-weight="600" fill="#8a8578">Author · Digital Garden</text></g>
<g><rect x="800" y="500" width="340" height="62" rx="31" fill="#C4B59D"/>
<g transform="translate(828,519)" fill="none" stroke="#1a1a1a" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></g>
<text x="864" y="540" font-size="19" font-weight="800" fill="#1a1a1a">khaliq-repos.pages.dev</text></g>
</svg>`;
}
