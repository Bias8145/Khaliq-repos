import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowUpRight } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { postPath } from '../lib/slug';
import { cn } from '../lib/utils';

interface Result { id: string; title: string; excerpt?: string; category?: string }

export default function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Result[]>([]);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    setQuery(''); setResults([]); setActive(0);
    const t = setTimeout(() => inputRef.current?.focus(), 30);
    return () => clearTimeout(t);
  }, [open ]);

  useEffect(() => {
    if (!open) return;
    const q = query.trim().replace(/[%_,()]/g, ' ');
    const t = setTimeout(async () => {
      let req = supabase.from('posts').select('id, title, excerpt, category')
        .eq('is_public', true).order('created_at', { ascending: false }).limit(8);
      if (q) req = req.or(`title.ilike.%${q}%,excerpt.ilike.%${q}%,category.ilike.%${q}%`);
      const { data } = await req;
      setResults((data as Result[]) || []);
      setActive(0);
    }, 180);
    return () => clearTimeout(t);
  }, [query, open ]);

  if (!open) return null;

  const go = (r: Result) => { onClose(); navigate(postPath(r)); };

  return (
    <div className="fixed inset-0 z-[120] bg-background/70 backdrop-blur-sm flex items-start justify-center px-4 pt-[12dvh]"
      onClick={onClose} role="dialog" aria-modal="true" aria-label="Search posts">
      <div className="w-full max-w-xl bg-card border border-border rounded-[1.5rem] shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 px-5 border-b border-border">
          <Search size={18} className="text-muted-foreground shrink-0" aria-hidden="true" />
          <input ref={inputRef} value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes, research…"
            className="w-full py-4 bg-transparent text-[16px] focus:outline-none placeholder:text-muted-foreground/70"
            aria-label="Search posts"
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              else if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(a + 1, results.length - 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, 0)); }
              else if (e.key === 'Enter' && results[active]) go(results[active]);
            }} />
          <kbd className="text-[10px] font-bold text-muted-foreground border border-border rounded-md px-1.5 py-0.5 shrink-0">ESC</kbd>
        </div>
        <div className="max-h-[50dvh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">No entries found.</p>
          ) : results.map((r, i) => (
            <button key={r.id} onClick={() => go(r)} onMouseEnter={() => setActive(i)}
              className={cn("w-full text-left px-4 py-3 rounded-xl flex items-start gap-3 transition-colors",
                i === active ? "bg-secondary" : "bg-transparent")}>
              <span className="flex-1 min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-primary">{r.category || 'Umum'}</span>
                <span className="block font-bold text-foreground truncate">{r.title}</span>
                {r.excerpt && <span className="block text-sm text-muted-foreground truncate">{r.excerpt}</span>}
              </span>
              <ArrowUpRight size={16} className="text-muted-foreground shrink-0 mt-1" aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
