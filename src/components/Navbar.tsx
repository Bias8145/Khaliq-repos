import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { LogOut, PenTool, Sun, Moon, Feather, Settings2, RefreshCw, Languages, Bookmark, Search, LayoutGrid, Hash, Layers, CircleUserRound, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useTheme } from '../lib/theme';
import { usePreferences } from '../lib/preferences';
import { useLanguage } from '../lib/language';
import { cn } from '../lib/utils';
import { useBookmarks } from '../hooks/useBookmarks';
import CommandPalette from './CommandPalette';

export default function Navbar() {
  const [showFontSettings, setShowFontSettings] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [scrolled, setScrolled] = useState(false);
  const { theme, setTheme } = useTheme();
  const { fontSize, setFontSize } = usePreferences();
  const { language, setLanguage, t } = useLanguage();
  const { bookmarkCount } = useBookmarks();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPalette, setShowPalette] = useState(false);
  const [activeSection, setActiveSection] = useState('repository');
  const [railExpanded, setRailExpanded] = useState(() => {
    try { return localStorage.getItem('khaliq-rail-expanded') !== '0'; } catch { return true; }
  });

  useEffect(() => {
    document.documentElement.style.setProperty('--rail-w', railExpanded ? '232px' : '72px');
    try { localStorage.setItem('khaliq-rail-expanded', railExpanded ? '1' : '0'); } catch {}
  }, [railExpanded]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowPalette(v => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const goSection = (id: string) => {
    setActiveSection(id);
    if (location.pathname !== '/') {
      navigate(`/#${id}`);
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    const handleScroll = () => {
        setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);

    return () => {
        subscription.unsubscribe();
        window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/');
  };

  return (
    <>
      <AnimatePresence>
        {showFontSettings && (
            <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-40 bg-background/20 backdrop-blur-sm"
                onClick={() => setShowFontSettings(false)}
            />
        )}
      </AnimatePresence>

      <nav className={cn(
          "fixed left-1/2 -translate-x-1/2 z-50 transition-all duration-500 ease-out flex items-center lg:hidden",
          scrolled
            ? "top-3 w-[calc(100%-2rem)] max-w-[1240px] bg-card/90 backdrop-blur-xl border border-border/80 shadow-sm rounded-full py-2 px-3 md:px-4 lg:bg-transparent lg:backdrop-blur-none lg:border-transparent lg:shadow-none lg:py-0 lg:px-0"
            : "top-4 w-[calc(100%-2rem)] max-w-[1240px] bg-card/70 backdrop-blur-md border border-border/50 shadow-none rounded-full py-2.5 px-3 md:px-4 lg:bg-transparent lg:backdrop-blur-none lg:border-transparent lg:shadow-none lg:py-0 lg:px-0"
      )} role="navigation" aria-label="Main navigation">
        <div className="relative w-full flex items-center justify-between gap-3 md:gap-6">
          
          <Link to="/" className="flex items-center gap-3 group z-50 relative shrink-0" aria-label="Khaliq Repository - Home">
            <div className="w-9 h-9 md:w-10 md:h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-all duration-300 shrink-0">
                <Feather size={18} strokeWidth={2.5} className="group-hover:-rotate-12 transition-transform duration-300" aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-sm md:text-[15px] leading-none text-foreground tracking-tight group-hover:text-primary transition-colors">
                Khaliq Repository
              </span>
            </div>
          </Link>

          <button onClick={() => setShowPalette(true)}
            className="hidden md:flex items-center gap-2 ml-auto px-3.5 py-2.5 rounded-full bg-card/70 backdrop-blur-xl border border-border/60 shadow-sm text-sm text-muted-foreground hover:text-foreground transition-colors"
            aria-label="Search posts (Ctrl K)">
            <Search size={15} aria-hidden="true" />
            <span className="hidden xl:inline">Search</span>
            <kbd className="text-[10px] font-bold border border-border rounded-md px-1.5 py-0.5 shrink-0">Ctrl K</kbd>
          </button>

          <div className="hidden md:flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-2 relative">
                
                {bookmarkCount > 0 && (
                  <Link 
                    to="/?tab=Bookmarks"
                    className="p-2.5 rounded-full bg-secondary/80 hover:bg-secondary text-muted-foreground hover:text-primary transition-colors flex items-center gap-1.5"
                    aria-label={`View ${bookmarkCount} bookmarks`}
                  >
                    <Bookmark size={18} aria-hidden="true" />
                    <span className="text-xs font-bold">{bookmarkCount}</span>
                  </Link>
                )}

                <div className="relative">
                    <button 
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowFontSettings(!showFontSettings);
                        }}
                        className={cn(
                            "p-2.5 rounded-full transition-colors relative group z-50",
                            showFontSettings ? "bg-primary text-primary-foreground" : "bg-secondary/80 hover:bg-secondary text-muted-foreground hover:text-foreground"
                        )}
                        aria-label={t('nav.settings')}
                        aria-expanded={showFontSettings}
                    >
                        <Settings2 size={18} aria-hidden="true" />
                    </button>

                    <AnimatePresence>
                        {showFontSettings && (
                            <motion.div
                                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                                className="absolute top-full right-0 mt-4 w-80 bg-card/95 backdrop-blur-xl border border-border/50 rounded-[2rem] shadow-md p-6 z-50 origin-top-right"
                                onClick={(e) => e.stopPropagation()}
                                role="dialog"
                                aria-label="Display settings"
                            >
                                <div className="flex items-center justify-between mb-6 pb-4 border-b border-border/50">
                                    <span className="text-xs font-bold uppercase text-muted-foreground tracking-wider">{t('nav.settings')}</span>
                                    <button onClick={() => setFontSize(16)} className="text-[10px] font-bold text-primary hover:underline flex items-center gap-1 bg-primary/10 px-2 py-1 rounded-full">
                                        <RefreshCw size={10} aria-hidden="true" /> Reset
                                    </button>
                                </div>
                                
                                <div className="space-y-6">
                                    <div className="flex items-center justify-between">
                                        <span className="text-sm font-bold text-foreground flex items-center gap-2">
                                            <Languages size={16} aria-hidden="true" /> {t('nav.language')}
                                        </span>
                                        <div className="flex bg-secondary/80 rounded-full p-1 border border-border/50" role="radiogroup" aria-label="Language selection">
                                            <button 
                                                onClick={() => setLanguage('en')}
                                                className={cn("px-4 py-1.5 rounded-full text-xs font-bold transition-all", language === 'en' ? "bg-card shadow-sm text-primary" : "text-muted-foreground hover:text-foreground")}
                                                role="radio"
                                                aria-checked={language === 'en'}
                                            >
                                                EN
                                            </button>
                                            <button 
                                                onClick={() => setLanguage('id')}
                                                className={cn("px-4 py-1.5 rounded-full text-xs font-bold transition-all", language === 'id' ? "bg-card shadow-sm text-primary" : "text-muted-foreground hover:text-foreground")}
                                                role="radio"
                                                aria-checked={language === 'id'}
                                            >
                                                ID
                                            </button>
                                        </div>
                                    </div>

                                    <div className="h-px bg-border/50"></div>

                                    <div>
                                        <div className="flex justify-between mb-3">
                                            <span className="text-sm font-bold text-foreground" id="font-size-label">Font Size</span>
                                            <span className="text-xs font-mono font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full" aria-live="polite">{fontSize}px</span>
                                        </div>
                                        <div className="flex items-center gap-4 bg-secondary/80 p-3 rounded-full border border-border/50">
                                            <span className="text-xs font-bold text-muted-foreground ml-2" aria-hidden="true">A</span>
                                            <input 
                                                type="range" 
                                                min="4" 
                                                max="24" 
                                                step="1"
                                                value={fontSize}
                                                onChange={(e) => setFontSize(parseInt(e.target.value))}
                                                className="w-full h-2 bg-border rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary"
                                                aria-labelledby="font-size-label"
                                                aria-valuemin={4}
                                                aria-valuemax={24}
                                                aria-valuenow={fontSize}
                                            />
                                            <span className="text-lg font-bold text-foreground mr-2" aria-hidden="true">A</span>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between pt-6 border-t border-border/50">
                                        <span className="text-sm font-bold text-foreground">Theme</span>
                                        <button 
                                            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                                            className="flex items-center gap-2 px-4 py-2 rounded-full bg-secondary/80 hover:bg-secondary border border-border/50 text-xs font-bold transition-colors"
                                            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                                        >
                                            {theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
                                            {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                                        </button>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {user && (
                    <div className="flex items-center gap-2 border-l border-border/50 pl-2 ml-1">
                        <Link 
                            to="/editor/new" 
                            className="flex items-center gap-2 px-4 py-2 rounded-full bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 transition-all hover:-translate-y-0.5"
                        >
                            <PenTool size={14} aria-hidden="true" />
                            {t('nav.write')}
                        </Link>
                        <button 
                            onClick={handleLogout} 
                            className="p-2.5 rounded-full bg-secondary/80 hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                            title={t('nav.signOut')}
                            aria-label="Sign out"
                        >
                            <LogOut size={16} aria-hidden="true" />
                        </button>
                    </div>
                )}
            </div>
          </div>

          <div className="flex items-center gap-2 md:hidden z-50 shrink-0 relative">
             {bookmarkCount > 0 && (
               <Link 
                 to="/?tab=Bookmarks"
                 className="p-2 bg-secondary/80 text-muted-foreground hover:text-primary rounded-full transition-colors flex items-center gap-1"
                 aria-label={`View ${bookmarkCount} bookmarks`}
               >
                 <Bookmark size={16} aria-hidden="true" />
                 <span className="text-xs font-bold">{bookmarkCount}</span>
               </Link>
             )}
             {user && (
                <>
                    <Link 
                        to="/editor/new" 
                        className="p-2 bg-primary/10 text-primary hover:bg-primary/20 rounded-full transition-colors"
                        title={t('nav.write')}
                        aria-label="Write new post"
                    >
                        <PenTool size={16} aria-hidden="true" />
                    </Link>
                    <button 
                        onClick={handleLogout} 
                        className="p-2 bg-destructive/10 text-destructive hover:bg-destructive/20 rounded-full transition-colors"
                        title={t('nav.signOut')}
                        aria-label="Sign out"
                    >
                        <LogOut size={16} aria-hidden="true" />
                    </button>
                </>
             )}
             <button onClick={() => setShowPalette(true)}
                className="p-2 rounded-full bg-secondary/80 text-muted-foreground hover:text-foreground transition-colors"
                aria-label="Search posts">
                <Search size={18} aria-hidden="true" />
             </button>
             <button
                onClick={(e) => {
                    e.stopPropagation();
                    setShowFontSettings(!showFontSettings);
                }}
                className={cn(
                    "p-2 rounded-full transition-colors relative z-50",
                    showFontSettings ? "bg-primary text-primary-foreground" : "bg-secondary/80 text-muted-foreground hover:bg-secondary"
                )}
                aria-label={t('nav.settings')}
                aria-expanded={showFontSettings}
             >
                <Settings2 size={18} aria-hidden="true" />
             </button>

             <AnimatePresence>
                {showFontSettings && (
                    <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        className="absolute top-full right-0 mt-4 w-[calc(100vw-2.5rem)] max-w-[320px] z-[60] bg-card/95 backdrop-blur-xl border border-border/50 p-6 shadow-md rounded-[2rem] origin-top-right cursor-default"
                        onClick={(e) => e.stopPropagation()}
                        role="dialog"
                        aria-label="Display settings"
                    >
                        <div className="flex items-center justify-between mb-6 pb-4 border-b border-border/50">
                            <span className="text-xs font-bold uppercase text-muted-foreground tracking-wider">{t('nav.settings')}</span>
                            <button onClick={() => setFontSize(12)} className="text-[10px] font-bold text-primary hover:underline flex items-center gap-1 bg-primary/10 px-2 py-1 rounded-full">
                                <RefreshCw size={10} aria-hidden="true" /> Reset
                            </button>
                        </div>
                        
                        <div className="space-y-6">
                            <div className="flex items-center justify-between">
                                <span className="text-sm font-bold text-foreground flex items-center gap-2">
                                    <Languages size={16} aria-hidden="true" /> {t('nav.language')}
                                </span>
                                <div className="flex bg-secondary/80 rounded-full p-1 border border-border/50" role="radiogroup" aria-label="Language selection">
                                    <button 
                                        onClick={() => setLanguage('en')}
                                        className={cn("px-4 py-1.5 rounded-full text-xs font-bold transition-all", language === 'en' ? "bg-card shadow-sm text-primary" : "text-muted-foreground hover:text-foreground")}
                                        role="radio"
                                        aria-checked={language === 'en'}
                                    >
                                        EN
                                    </button>
                                    <button 
                                        onClick={() => setLanguage('id')}
                                        className={cn("px-4 py-1.5 rounded-full text-xs font-bold transition-all", language === 'id' ? "bg-card shadow-sm text-primary" : "text-muted-foreground hover:text-foreground")}
                                        role="radio"
                                        aria-checked={language === 'id'}
                                    >
                                        ID
                                    </button>
                                </div>
                            </div>

                            <div className="h-px bg-border/50"></div>

                            <div>
                                <div className="flex justify-between mb-3">
                                     <span className="text-sm font-bold text-foreground" id="font-size-label-mobile">Font Size</span>
                                     <span className="text-xs font-mono font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full" aria-live="polite">{fontSize}px</span>
                                </div>
                                <div className="flex items-center gap-4 bg-secondary/80 p-3 rounded-full border border-border/50">
                                    <span className="text-xs font-bold text-muted-foreground ml-2" aria-hidden="true">A</span>
                                    <input 
                                        type="range" 
                                        min="4" 
                                        max="24" 
                                        step="1"
                                        value={fontSize}
                                        onChange={(e) => setFontSize(parseInt(e.target.value))}
                                        className="w-full h-2 bg-border rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary"
                                        aria-labelledby="font-size-label-mobile"
                                        aria-valuemin={4}
                                        aria-valuemax={24}
                                        aria-valuenow={fontSize}
                                    />
                                    <span className="text-lg font-bold text-foreground mr-2" aria-hidden="true">A</span>
                                </div>
                            </div>

                            <div className="flex items-center justify-between pt-6 border-t border-border/50">
                                <span className="text-sm font-bold text-foreground">Theme</span>
                                <button 
                                    onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                                    className="flex items-center gap-2 px-4 py-2 rounded-full bg-secondary/80 hover:bg-secondary border border-border/50 text-xs font-bold transition-colors"
                                    aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                                >
                                    {theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
                                    {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                                </button>
                            </div>
                        </div>
                    </motion.div>
                )}
             </AnimatePresence>
          </div>
        </div>
      </nav>

      {/* Desktop vertical rail: collapses to icon rail, expands to full sidebar */}
      <aside className={cn(
          "hidden lg:flex fixed left-0 top-0 z-50 h-dvh flex-col border-r border-border/60 bg-card/80 backdrop-blur-xl px-3 py-5 transition-[width] duration-300 ease-out overflow-visible",
          railExpanded ? "w-[232px]" : "w-[72px]"
        )} aria-label="Main navigation">
        <Link to="/" onClick={() => setActiveSection('repository')}
          className={cn("flex items-center gap-3 px-2 pb-5 shrink-0", !railExpanded && "justify-center px-0")}
          aria-label="Khaliq Repository - Home" title="Khaliq Repository">
          <span className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Feather size={18} strokeWidth={2.5} aria-hidden="true" />
          </span>
          {railExpanded && <span className="font-bold text-[15px] leading-tight tracking-tight whitespace-nowrap">Khaliq<br/>Repository</span>}
        </Link>

        <button onClick={() => setShowPalette(true)} title="Search (Ctrl K)" aria-label="Search posts (Ctrl K)"
          className={cn("flex items-center gap-2.5 rounded-xl border border-border/60 bg-secondary/50 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4 shrink-0",
            railExpanded ? "px-3.5 py-2.5" : "justify-center py-3")}>
          <Search size={16} aria-hidden="true" />
          {railExpanded && <><span>Search…</span><kbd className="ml-auto text-[10px] font-bold border border-border rounded-md px-1.5 py-0.5">Ctrl K</kbd></>}
        </button>

        <nav className="flex flex-col gap-1" aria-label="Sections">
          {([
            { id: 'repository', label: 'Repository', Icon: LayoutGrid },
            { id: 'topics', label: 'Topics', Icon: Hash },
            { id: 'series', label: 'Series', Icon: Layers },
            { id: 'about', label: 'About', Icon: CircleUserRound },
          ] as const).map(({ id, label, Icon }) => {
            const active = activeSection === id && (id !== 'repository' || location.pathname === '/');
            return (
              <button key={id} title={label} aria-label={label} aria-current={active ? 'page' : undefined}
                onClick={() => {
                  if (id === 'repository') { setActiveSection('repository'); navigate('/'); window.scrollTo({ top: 0, behavior: 'smooth' }); }
                  else goSection(id);
                }}
                className={cn("flex items-center gap-3 rounded-xl text-sm transition-colors",
                  railExpanded ? "px-3.5 py-2.5" : "justify-center py-3",
                  active ? "bg-foreground text-background font-semibold" : "text-muted-foreground hover:text-foreground hover:bg-secondary/60")}>
                <Icon size={18} aria-hidden="true" className="shrink-0" />
                {railExpanded && <span className="whitespace-nowrap">{label}</span>}
              </button>
            );
          })}
          {bookmarkCount > 0 && (
            <Link to="/?tab=Bookmarks" title="Bookmarks" aria-label={`View ${bookmarkCount} bookmarks`}
              className={cn("flex items-center gap-3 rounded-xl text-sm text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors",
                railExpanded ? "px-3.5 py-2.5" : "justify-center py-3")}>
              <Bookmark size={18} aria-hidden="true" className="shrink-0" />
              {railExpanded && <span className="whitespace-nowrap">Bookmarks</span>}
              <span className={cn("text-[11px] font-bold bg-secondary rounded-full px-1.5 py-0.5", railExpanded && "ml-auto")}>{bookmarkCount}</span>
            </Link>
          )}
        </nav>

        <div className="flex-1" />

        {user && (
          <div className="flex flex-col gap-1 pb-1">
            <Link to="/editor/new" title={t('nav.write')} aria-label="Write new post"
              className={cn("flex items-center gap-3 rounded-xl text-sm bg-primary text-primary-foreground font-semibold hover:opacity-90 transition-opacity",
                railExpanded ? "px-3.5 py-2.5" : "justify-center py-3")}>
              <PenTool size={18} aria-hidden="true" className="shrink-0" />
              {railExpanded && <span className="whitespace-nowrap">{t('nav.write')}</span>}
            </Link>
            <button onClick={handleLogout} title={t('nav.signOut')} aria-label="Sign out"
              className={cn("flex items-center gap-3 rounded-xl text-sm text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors",
                railExpanded ? "px-3.5 py-2.5" : "justify-center py-3")}>
              <LogOut size={18} aria-hidden="true" className="shrink-0" />
              {railExpanded && <span className="whitespace-nowrap">{t('nav.signOut')}</span>}
            </button>
          </div>
        )}

        <div className="relative">
          <button onClick={(e) => { e.stopPropagation(); setShowFontSettings(!showFontSettings); }}
            title={t('nav.settings')} aria-label={t('nav.settings')} aria-expanded={showFontSettings}
            className={cn("w-full flex items-center gap-3 rounded-xl text-sm transition-colors",
              railExpanded ? "px-3.5 py-2.5" : "justify-center py-3",
              showFontSettings ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-secondary/60")}>
            <Settings2 size={18} aria-hidden="true" className="shrink-0" />
            {railExpanded && <span className="whitespace-nowrap">{t('nav.settings')}</span>}
          </button>
          <AnimatePresence>
             {showFontSettings && (
                 <motion.div
                     initial={{ opacity: 0, y: 10, scale: 0.95 }}
                     animate={{ opacity: 1, y: 0, scale: 1 }}
                     exit={{ opacity: 0, y: 10, scale: 0.95 }}
                     className="absolute left-full bottom-0 ml-3 w-[320px] z-[60] bg-card/95 backdrop-blur-xl border border-border/50 p-6 shadow-md rounded-[2rem] origin-bottom-left cursor-default"
                     onClick={(e) => e.stopPropagation()}
                     role="dialog"
                     aria-label="Display settings"
                 >
                     <div className="flex items-center justify-between mb-6 pb-4 border-b border-border/50">
                         <span className="text-xs font-bold uppercase text-muted-foreground tracking-wider">{t('nav.settings')}</span>
                         <button onClick={() => setFontSize(12)} className="text-[10px] font-bold text-primary hover:underline flex items-center gap-1 bg-primary/10 px-2 py-1 rounded-full">
                             <RefreshCw size={10} aria-hidden="true" /> Reset
                         </button>
                     </div>
                     
                     <div className="space-y-6">
                         <div className="flex items-center justify-between">
                             <span className="text-sm font-bold text-foreground flex items-center gap-2">
                                 <Languages size={16} aria-hidden="true" /> {t('nav.language')}
                             </span>
                             <div className="flex bg-secondary/80 rounded-full p-1 border border-border/50" role="radiogroup" aria-label="Language selection">
                                 <button 
                                     onClick={() => setLanguage('en')}
                                     className={cn("px-4 py-1.5 rounded-full text-xs font-bold transition-all", language === 'en' ? "bg-card shadow-sm text-primary" : "text-muted-foreground hover:text-foreground")}
                                     role="radio"
                                     aria-checked={language === 'en'}
                                 >
                                     EN
                                 </button>
                                 <button 
                                     onClick={() => setLanguage('id')}
                                     className={cn("px-4 py-1.5 rounded-full text-xs font-bold transition-all", language === 'id' ? "bg-card shadow-sm text-primary" : "text-muted-foreground hover:text-foreground")}
                                     role="radio"
                                     aria-checked={language === 'id'}
                                 >
                                     ID
                                 </button>
                             </div>
                         </div>

                         <div className="h-px bg-border/50"></div>

                         <div>
                             <div className="flex justify-between mb-3">
                                  <span className="text-sm font-bold text-foreground" id="font-size-label-rail">Font Size</span>
                                  <span className="text-xs font-mono font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full" aria-live="polite">{fontSize}px</span>
                             </div>
                             <div className="flex items-center gap-4 bg-secondary/80 p-3 rounded-full border border-border/50">
                                 <span className="text-xs font-bold text-muted-foreground ml-2" aria-hidden="true">A</span>
                                 <input 
                                     type="range" 
                                     min="4" 
                                     max="24" 
                                     step="1"
                                     value={fontSize}
                                     onChange={(e) => setFontSize(parseInt(e.target.value))}
                                     className="w-full h-2 bg-border rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary"
                                     aria-labelledby="font-size-label-rail"
                                     aria-valuemin={4}
                                     aria-valuemax={24}
                                     aria-valuenow={fontSize}
                                 />
                                 <span className="text-lg font-bold text-foreground mr-2" aria-hidden="true">A</span>
                             </div>
                         </div>

                         <div className="flex items-center justify-between pt-6 border-t border-border/50">
                             <span className="text-sm font-bold text-foreground">Theme</span>
                             <button 
                                 onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                                 className="flex items-center gap-2 px-4 py-2 rounded-full bg-secondary/80 hover:bg-secondary border border-border/50 text-xs font-bold transition-colors"
                                 aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                             >
                                 {theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
                                 {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                             </button>
                         </div>
                     </div>
                 </motion.div>
             )}
          </AnimatePresence>
        </div>

        <button onClick={() => setRailExpanded(v => !v)}
          title={railExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
          aria-label={railExpanded ? 'Collapse sidebar' : 'Expand sidebar'} aria-expanded={railExpanded}
          className={cn("mt-1 flex items-center gap-3 rounded-xl text-sm text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors",
            railExpanded ? "px-3.5 py-2.5" : "justify-center py-3")}>
          {railExpanded
            ? <><PanelLeftClose size={18} aria-hidden="true" className="shrink-0" /><span className="whitespace-nowrap">Collapse</span></>
            : <PanelLeftOpen size={18} aria-hidden="true" className="shrink-0" />}
        </button>
      </aside>

      {/* Mobile bottom tab bar (home only; article keeps its action bar) */}
      {location.pathname === '/' && (
        <nav className="lg:hidden fixed left-1/2 -translate-x-1/2 z-50 flex items-stretch gap-[2px] p-1 rounded-full bg-card/85 backdrop-blur-xl border border-border/60 shadow-lg"
          style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)' }}
          aria-label="Sections">
          {([
            { id: 'repository', label: 'Repository', Icon: LayoutGrid },
            { id: 'topics', label: 'Topics', Icon: Hash },
            { id: 'series', label: 'Series', Icon: Layers },
            { id: 'about', label: 'About', Icon: CircleUserRound },
          ] as const).map(({ id, label, Icon }) => {
            const active = activeSection === id;
            return (
              <button key={id} aria-label={label} aria-current={active ? 'page' : undefined}
                onClick={() => {
                  if (id === 'repository') { setActiveSection('repository'); window.scrollTo({ top: 0, behavior: 'smooth' }); }
                  else goSection(id);
                }}
                className={cn("flex flex-col items-center gap-[2px] px-4 py-1.5 rounded-full text-[10px] leading-none transition-colors",
                  active ? "bg-foreground text-background font-semibold" : "text-muted-foreground")}>
                <Icon size={19} aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      )}
      <CommandPalette open={showPalette} onClose={() => setShowPalette(false)} />
    </>
  );
}
