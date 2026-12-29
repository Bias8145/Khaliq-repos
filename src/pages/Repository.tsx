import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { Link, useSearchParams, useLocation } from 'react-router-dom';
import { supabase, type Post } from '../lib/supabase';
import { format } from 'date-fns';
import { Eye, EyeOff, Plus, Search, ArrowUpRight, Filter, Layers, Trash2, Heart, Archive, Pin, PinOff, ExternalLink, Github, LayoutGrid, List, X, Link as LinkIcon, Edit3, Book, Microscope, MessageSquareQuote, Bookmark } from 'lucide-react';
import { cn, calculateReadingTime } from '../lib/utils';
import { useToast } from '../components/ui/Toast';
import { useLanguage } from '../lib/language';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useDebounce } from '../hooks/useDebounce';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { useBookmarks } from '../hooks/useBookmarks';
import { PostCardSkeleton, ProfileCardSkeleton, StatsCardSkeleton, BookmarkIcon, BookmarksList } from '../components/ui';
import { EmptyState } from '../components/ui/EmptyState';
import { HighlightText } from '../components/ui/SearchHighlight';
import { postPath } from '../lib/slug';
import { loadLastRead } from '../lib/reading';

export default function Repository() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSearch = searchParams.get('search') || '';
  
  const [posts, setPosts] = useState<Post[]>([]);
  const [filteredPosts, setFilteredPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [isAdmin, setIsAdmin] = useState(false);
  const [activeTab, setActiveTab] = useState('All');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [siteVisits, setSiteVisits] = useState(0);
  const [totalViews, setTotalViews] = useState(0);
  const [totalLikes, setTotalLikes] = useState(0);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [searchInputFocused, setSearchInputFocused] = useState(false);
  const [showBookmarks, setShowBookmarks] = useState(false);
  const [sortMode, setSortMode] = useState<'latest' | 'oldest' | 'most-read' | 'most-liked'>('latest');
  const location = useLocation();
  const lastRead = useMemo(() => loadLastRead(), []);

  const { toast } = useToast();
  const { t } = useLanguage();
  const { bookmarks, toggleBookmark, isBookmarked, removeBookmark, clearBookmarks } = useBookmarks();
  
  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  useKeyboardShortcuts({
    onSearch: () => {
      const input = document.getElementById('search-input');
      input?.focus();
    }
  });

  useEffect(() => {
    checkUser();
    fetchPosts();
    fetchAnalytics();
    
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    if (tabParam) {
        setActiveTab(tabParam);
    }
  }, []);

  useEffect(() => {
    if (!loading && location.hash) {
      const el = document.getElementById(location.hash.slice(1));
      if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    }
  }, [loading, location.hash]);

  useEffect(() => {
    if (debouncedSearchQuery !== initialSearch) {
      if (debouncedSearchQuery) {
        setSearchParams({ search: debouncedSearchQuery });
      } else {
        setSearchParams({});
      }
    }
  }, [debouncedSearchQuery, initialSearch, setSearchParams]);

  const checkUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    setIsAdmin(!!user);
  };

  const fetchAnalytics = async () => {
    const { data: visits } = await supabase
        .from('site_visits')
        .select('count')
        .eq('date', new Date().toISOString().split('T')[0])
        .single();
    
    if (visits) setSiteVisits(visits.count);

    const { data: postsStats } = await supabase
        .from('posts')
        .select('view_count, likes');
    
    if (postsStats) {
        const views = postsStats.reduce((acc, curr) => acc + (curr.view_count || 0), 0);
        const likes = postsStats.reduce((acc, curr) => acc + (curr.likes || 0), 0);
        setTotalViews(views);
        setTotalLikes(likes);
    }
  };

  const fetchPosts = async () => {
    try {
      const { data, error } = await supabase
        .from('posts')
        .select('*')
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data) {
        setPosts(data);
        setFilteredPosts(data);
      }
    } catch (error) {
      console.error("Error fetching posts:", error);
      toast("Failed to load posts", "error");
    } finally {
      setLoading(false);
    }
  };

  const visiblePosts = useMemo(
    () => posts.filter(post => isAdmin || post.is_public),
    [posts, isAdmin]
  );

  const topicCounts = useMemo(() => {
    const counts = new Map<string, number>();
    visiblePosts.forEach(post => {
      const key = post.category || 'Umum';
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [visiblePosts]);

  const seriesList = useMemo(() => {
    const groups = new Map<string, number>();
    visiblePosts.forEach(post => {
      const key = post.subcategory || post.category;
      if (key) groups.set(key, (groups.get(key) || 0) + 1);
    });
    return [...groups.entries()].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]).slice(0, 4);
  }, [visiblePosts]);

  const mostRead = useMemo(
    () => [...visiblePosts].sort((a, b) => (b.view_count || 0) - (a.view_count || 0)).slice(0, 4),
    [visiblePosts]
  );

  const handleCopyLink = useCallback((e: React.MouseEvent, post: Post) => {
      e.stopPropagation();
      const url = `${window.location.origin}${postPath(post)}`;
      navigator.clipboard.writeText(url);
      toast(t('post.linkCopied'), "success");
  }, [toast, t]);

  const confirmDelete = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setDeleteId(id);
  };

  const handleDelete = async () => {
    if (!deleteId) return;

    try {
        const { error } = await supabase.from('posts').delete().eq('id', deleteId);
        if (error) throw error;
        
        toast("Post deleted successfully", "success");
        setPosts(posts.filter(p => p.id !== deleteId));
        setDeleteId(null);
    } catch (err: any) {
        toast("Failed to delete post", "error");
    }
  };

  const toggleVisibility = async (e: React.MouseEvent, post: Post) => {
    e.stopPropagation();
    const newIsPublic = !post.is_public;

    try {
        const { error } = await supabase
            .from('posts')
            .update({ is_public: newIsPublic })
            .eq('id', post.id);

        if (error) throw error;

        const updatedPosts = posts.map(p => 
            p.id === post.id ? { ...p, is_public: newIsPublic } : p
        );
        setPosts(updatedPosts);
        
        toast(newIsPublic ? "Post is now Public" : "Post is now Private", "info");
    } catch (err: any) {
        toast(`Failed to update visibility: ${err.message}`, "error");
    }
  };

  const togglePin = async (e: React.MouseEvent, post: Post) => {
    e.stopPropagation();
    const newIsPinned = !post.is_pinned;

    try {
        const { error } = await supabase
            .from('posts')
            .update({ is_pinned: newIsPinned })
            .eq('id', post.id);

        if (error) throw error;

        const updatedPosts = posts.map(p => 
            p.id === post.id ? { ...p, is_pinned: newIsPinned } : p
        ).sort((a, b) => {
            const aPinned = a.is_pinned ? 1 : 0;
            const bPinned = b.is_pinned ? 1 : 0;
            if (aPinned !== bPinned) return bPinned - aPinned;
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        });

        setPosts(updatedPosts);
        toast(newIsPinned ? t('repo.pinSuccess') : t('repo.unpinSuccess'), "info");
    } catch (err: any) {
        toast(`Failed to update pin status: ${err.message}`, "error");
    }
  };

  const handleBookmarkToggle = useCallback((post: { id: string; title: string; excerpt?: string; category?: string }) => {
    const wasBookmarked = isBookmarked(post.id);
    toggleBookmark(post);
    
    if (wasBookmarked) {
      toast("Removed from bookmarks", "info");
    } else {
      toast("Added to bookmarks", "success");
    }
  }, [isBookmarked, toggleBookmark, toast]);

  useEffect(() => {
    let filtered = posts;
    
    if (!isAdmin && !loading) {
        filtered = filtered.filter(p => p.is_public);
    }

    if (activeTab === 'Drafts') {
        filtered = filtered.filter(p => p.status === 'draft');
    } else if (activeTab === 'Bookmarks') {
        filtered = filtered.filter(p => isBookmarked(p.id));
    } else if (activeTab !== 'All') {
        filtered = filtered.filter(p => p.category === activeTab || p.subcategory === activeTab);
    }

    if (debouncedSearchQuery) {
      const lowerQuery = debouncedSearchQuery.toLowerCase();
      filtered = filtered.filter(post => 
        post.title.toLowerCase().includes(lowerQuery) || 
        post.excerpt?.toLowerCase().includes(lowerQuery) ||
        post.category?.toLowerCase().includes(lowerQuery) ||
        post.subcategory?.toLowerCase().includes(lowerQuery)
      );
    }
    const sorted = [...filtered];
    if (sortMode === 'oldest') sorted.sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at));
    else if (sortMode === 'most-read') sorted.sort((a, b) => (b.view_count || 0) - (a.view_count || 0));
    else if (sortMode === 'most-liked') sorted.sort((a, b) => (b.likes || 0) - (a.likes || 0));
    else sorted.sort((a, b) => Number(b.is_pinned || false) - Number(a.is_pinned || false) || +new Date(b.created_at) - +new Date(a.created_at));
    setFilteredPosts(sorted);
  }, [debouncedSearchQuery, posts, isAdmin, loading, activeTab, isBookmarked, sortMode]);

  const stats = {
    total: posts.length,
    public: posts.filter(p => p.is_public).length,
    drafts: posts.filter(p => p.status === 'draft').length,
    research: posts.filter(p => p.category === 'Penelitian').length,
  };

  const tabs = [
      { id: 'All', label: t('repo.tabs.all'), icon: Layers },
      { id: 'Catatan', label: t('repo.tabs.notes'), icon: Book },
      { id: 'Penelitian', label: t('repo.tabs.research'), icon: Microscope },
      { id: 'Bahasan', label: t('repo.tabs.discussion'), icon: MessageSquareQuote }
  ];
  
  if (isAdmin) {
    tabs.push({ id: 'Drafts', label: t('repo.tabs.drafts'), icon: Archive });
  }
  
  if (bookmarks.length > 0) {
    tabs.push({ id: 'Bookmarks', label: 'Bookmarks', icon: Bookmark });
  }

  const renderPostActions = (post: Post) => (
    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
      <BookmarkIcon isBookmarked={isBookmarked(post.id)}
        onClick={() => handleBookmarkToggle({ id: post.id, title: post.title, excerpt: post.excerpt, category: post.category })}
        size={16} />
      <button onClick={(e) => handleCopyLink(e, post)}
        className="p-2 rounded-full bg-secondary text-muted-foreground hover:bg-primary/10 hover:text-primary transition-colors"
        title={t('post.copyLink')} aria-label={t('post.copyLink')}>
        <LinkIcon size={14} aria-hidden="true" />
      </button>
      {isAdmin && (
        <>
          <Link to={`/editor/${post.id}`} className="p-2 rounded-full hover:bg-secondary text-muted-foreground hover:text-primary transition-colors" title="Edit Post" aria-label="Edit post">
            <Edit3 size={14} aria-hidden="true" />
          </Link>
          <button onClick={(e) => togglePin(e, post)}
            className={cn("p-2 rounded-full hover:bg-secondary transition-colors", post.is_pinned ? "text-primary bg-primary/10" : "text-muted-foreground")}
            title={post.is_pinned ? t('repo.unpin') : t('repo.pin')} aria-label={post.is_pinned ? 'Unpin post' : 'Pin post'}>
            {post.is_pinned ? <PinOff size={14} aria-hidden="true" /> : <Pin size={14} aria-hidden="true" />}
          </button>
          <button onClick={(e) => toggleVisibility(e, post)}
            className={cn("p-2 rounded-full hover:bg-secondary transition-colors", post.is_public ? "text-emerald-500" : "text-orange-500")}
            title={post.is_public ? t('repo.makePrivate') : t('repo.makePublic')} aria-label={post.is_public ? 'Make private' : 'Make public'}>
            {post.is_public ? <Eye size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />}
          </button>
          <button onClick={(e) => confirmDelete(e, post.id)}
            className="p-2 rounded-full hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
            title={t('repo.delete')} aria-label="Delete post">
            <Trash2 size={14} aria-hidden="true" />
          </button>
        </>
      )}
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen pt-28 md:pt-32 lg:pt-16 px-5 md:px-7 max-w-[1240px] mx-auto pb-32 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-10 lg:gap-14">
          <div className="lg:col-span-8 space-y-8">
            <div className="animate-pulse space-y-4">
              <div className="h-6 w-40 bg-secondary rounded-full"></div>
              <div className="h-10 w-64 bg-secondary rounded-lg"></div>
              <div className="h-4 w-80 bg-secondary rounded"></div>
            </div>
            <div className="space-y-4">
              {[1, 2, 3].map(i => (
                <PostCardSkeleton key={i} />
              ))}
            </div>
          </div>
          <div className="lg:col-span-4 space-y-6">
            <ProfileCardSkeleton />
            <StatsCardSkeleton />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-28 md:pt-32 lg:pt-16 px-5 md:px-7 max-w-[1240px] mx-auto pb-32 lg:pb-20">
      <ConfirmDialog 
        isOpen={!!deleteId}
        title={t('repo.deleteTitle')}
        message={t('repo.deleteMsg')}
        confirmText={t('editor.confirm')}
        cancelText={t('editor.cancel')}
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-10 lg:gap-14">
        
        <div className="min-w-0 flex flex-col gap-6">
            
            <section className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-8 items-end pb-2">
                <div>
                    <p className="flex items-center gap-2.5 text-[11px] font-bold tracking-[0.18em] uppercase text-primary mb-4">
                        <span className="w-[7px] h-[7px] rounded-full bg-primary" aria-hidden="true"></span>
                        Public archive · Digital garden
                    </p>
                    <h1 className="text-[38px] md:text-[48px] font-bold text-foreground leading-[1.02] tracking-tight mb-4">
                        Notes that keep growing.
                    </h1>
                    <p className="text-muted-foreground max-w-[560px] text-base md:text-[17px] leading-relaxed">
                        Catatan, penelitian, puisi, dan eksplorasi teknologi — dirawat sebagai taman digital, saling terhubung dan terus bertumbuh.
                    </p>
                    <div className="flex items-center gap-3 mt-6">
                      {bookmarks.length > 0 && (
                        <button onClick={() => setShowBookmarks(true)}
                          className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-secondary text-foreground text-sm font-bold hover:bg-secondary/80 transition-colors border border-border"
                          aria-label={`View ${bookmarks.length} bookmarks`}>
                          <Bookmark size={16} className="text-primary" aria-hidden="true" /> {bookmarks.length}
                        </button>
                      )}
                      {isAdmin && (
                          <Link to="/editor/new" className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-primary-foreground text-sm font-bold hover:opacity-90 transition-opacity">
                              <Plus size={17} aria-hidden="true" /> {t('repo.newEntry')}
                          </Link>
                      )}
                    </div>
                </div>

                <article id="about" className="scroll-mt-28 bg-card border border-border rounded-[1.75rem] p-6 shadow-sm">
                    <div className="flex items-center gap-4 mb-4">
                        <div className="w-14 h-14 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xl font-bold shrink-0" aria-hidden="true">B</div>
                        <div className="min-w-0">
                            <h2 className="text-lg font-bold text-foreground leading-tight">Bias Fajar Khaliq</h2>
                            <p className="text-[10px] text-primary font-bold mt-1 uppercase tracking-[0.14em]">Industrial Pro &amp; Dev · West Java</p>
                        </div>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed mb-5">
                        Specializing in <strong className="text-foreground">Water Treatment Technology</strong> and <strong className="text-foreground">Android System Development</strong>. Driven by efficiency, HSE compliance, and open-source collaboration.
                    </p>
                    <div className="flex flex-wrap gap-1.5 mb-5">
                        {['Water Treatment', 'Android Dev', 'AutoCAD', 'Data Analysis'].map(skill => (
                            <span key={skill} className="px-2.5 py-1 rounded-full border border-border text-xs text-muted-foreground">{skill}</span>
                        ))}
                    </div>
                    <div className="flex gap-2 pt-4 border-t border-border">
                        <a href="https://xdaforums.com/m/khaliq-morpheus.13212421/" target="_blank" rel="noreferrer" className="flex-1 inline-flex justify-center items-center gap-1.5 text-xs font-bold text-foreground bg-secondary py-2.5 rounded-full hover:bg-primary hover:text-primary-foreground transition-colors">
                            XDA Profile <ExternalLink size={12} aria-hidden="true" />
                        </a>
                        <a href="https://github.com/Bias8145" target="_blank" rel="noreferrer" className="flex-1 inline-flex justify-center items-center gap-1.5 text-xs font-bold text-foreground bg-secondary py-2.5 rounded-full hover:bg-primary hover:text-primary-foreground transition-colors">
                            GitHub <Github size={12} aria-hidden="true" />
                        </a>
                    </div>
                </article>
            </section>

            <div className="border-y border-border py-3 flex flex-col md:flex-row gap-3 justify-between md:items-center">
                
                <div className="flex gap-1 overflow-x-auto w-full md:w-auto no-scrollbar -mx-1 px-1" role="tablist" aria-label="Category filters">
                    {tabs.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={cn(
                                "px-4 py-2 rounded-full text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2",
                                activeTab === tab.id 
                                    ? "bg-primary text-primary-foreground" 
                                    : "bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground"
                            )}
                            role="tab"
                            aria-selected={activeTab === tab.id}
                            aria-controls={`${tab.id}-panel`}
                        >
                            <tab.icon size={16} className={cn(activeTab === tab.id ? "opacity-100" : "opacity-70")} aria-hidden="true" />
                            {tab.label}
                        </button>
                    ))}
                </div>

                <div className={cn(
                  "flex items-center gap-2 w-full md:w-auto bg-secondary/50 rounded-full p-1.5 border border-border/50 transition-all",
                  searchInputFocused && "border-primary/50 bg-secondary/80"
                )}>
                    <div className="relative w-full md:w-64 flex items-center">
                        <Search className="absolute left-3 text-muted-foreground" size={16} aria-hidden="true" />
                        <input 
                            id="search-input"
                            type="search" 
                            placeholder={t('repo.search')} 
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onFocus={() => setSearchInputFocused(true)}
                            onBlur={() => setSearchInputFocused(false)}
                            className="w-full bg-transparent border-none py-2 pl-10 pr-8 text-sm focus:outline-none focus:ring-0 transition-all placeholder:text-muted-foreground/70"
                            aria-label="Search posts"
                        />
                        {searchQuery && (
                            <button 
                                onClick={() => setSearchQuery('')}
                                className="absolute right-2 p-1 rounded-full hover:bg-border text-muted-foreground transition-colors"
                                aria-label="Clear search"
                            >
                                <X size={14} aria-hidden="true" />
                            </button>
                        )}
                    </div>
                    <label className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground shrink-0">
                        Sort
                        <select value={sortMode} onChange={(e) => setSortMode(e.target.value as typeof sortMode)}
                            className="bg-transparent text-foreground font-semibold text-xs focus:outline-none cursor-pointer" aria-label="Sort posts">
                            <option value="latest">Latest</option>
                            <option value="oldest">Oldest</option>
                            <option value="most-read">Most read</option>
                            <option value="most-liked">Most liked</option>
                        </select>
                    </label>
                    <div className="w-px h-5 bg-border/80 mx-1 hidden md:block" aria-hidden="true"></div>
                    <div className="hidden md:flex gap-1 pr-1" role="group" aria-label="View mode">
                        <button 
                            onClick={() => setViewMode('list')} 
                            className={cn("p-2 rounded-full transition-colors", viewMode === 'list' ? "bg-card shadow-sm text-primary" : "text-muted-foreground hover:text-foreground")}
                            aria-label="List view"
                            aria-pressed={viewMode === 'list'}
                        >
                            <List size={16} aria-hidden="true" />
                        </button>
                        <button 
                            onClick={() => setViewMode('grid')} 
                            className={cn("p-2 rounded-full transition-colors", viewMode === 'grid' ? "bg-card shadow-sm text-primary" : "text-muted-foreground hover:text-foreground")}
                            aria-label="Grid view"
                            aria-pressed={viewMode === 'grid'}
                        >
                            <LayoutGrid size={16} aria-hidden="true" />
                        </button>
                    </div>
                </div>
            </div>

            <div role="tabpanel" aria-label={`${activeTab} posts`} id={`${activeTab}-panel`}>
                {filteredPosts.length === 0 ? (
                    <EmptyState
                        icon={activeTab === 'Bookmarks' ? Bookmark : Filter}
                        title={activeTab === 'Bookmarks' ? 'No bookmarks yet' : t('repo.noEntries')}
                        description={activeTab === 'Bookmarks' ? 'Save posts to read later by clicking the bookmark icon.' : 'Try adjusting your search or filter criteria'}
                        action={isAdmin && activeTab !== 'Bookmarks' ? (
                            <Link to="/editor/new" className="text-primary text-sm font-bold hover:underline">{t('repo.newEntry')}</Link>
                        ) : undefined}
                    />
                ) : (
                  <>
                    {(() => { const post = filteredPosts[0]; return (
                      <article className="relative bg-card border border-border rounded-[1.75rem] p-6 md:p-8 mb-2 shadow-sm">
                        {post.status === 'draft' && (
                          <span className="absolute top-0 right-6 px-3 py-1 bg-orange-500 text-white text-[10px] font-bold uppercase tracking-wider rounded-b-xl">Draft</span>
                        )}
                        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary mb-4">
                          {post.is_pinned ? 'Featured · Pinned' : 'Featured'} · {post.category || 'Umum'}{post.subcategory ? ` · ${post.subcategory}` : ''}
                        </p>
                        <Link to={postPath(post)} className="block">
                          <h2 className="text-[26px] md:text-[32px] font-bold leading-[1.15] tracking-tight text-foreground hover:text-primary transition-colors">
                            <HighlightText text={post.title} query={debouncedSearchQuery} />
                          </h2>
                        </Link>
                        <p className="text-muted-foreground text-[15px] leading-relaxed mt-3 max-w-[640px] line-clamp-3">
                          <HighlightText text={post.summary || post.excerpt || post.content.substring(0, 200) + '...'} query={debouncedSearchQuery} />
                        </p>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 mt-6 text-[13px] text-muted-foreground">
                          <time dateTime={post.created_at}>{format(new Date(post.created_at), 'MMM d, yyyy')}</time>
                          <span>{calculateReadingTime(post.content)} min read</span>
                          <span className="hidden sm:inline">/post/{postPath(post).slice(6)}</span>
                          <span className="ml-auto flex items-center gap-2">
                            {renderPostActions(post)}
                            <Link to={postPath(post)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-foreground text-background text-[13px] font-bold hover:opacity-90 transition-opacity">
                              Read <ArrowUpRight size={14} aria-hidden="true" />
                            </Link>
                          </span>
                        </div>
                      </article>
                    ); })()}

                    <div className={cn(viewMode === 'grid' ? "grid grid-cols-1 md:grid-cols-2 gap-x-8" : "")}>
                      {filteredPosts.slice(1).map(post => (
                        <article key={post.id} className="group grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[92px_minmax(0,1fr)_auto] gap-x-5 gap-y-2 py-6 border-b border-border items-start">
                          <div className="hidden md:block text-[13px] text-muted-foreground leading-relaxed pt-1">
                            {format(new Date(post.created_at), 'MMM yyyy')}
                            <span className="block">{calculateReadingTime(post.content)} min</span>
                          </div>
                          <div className="min-w-0">
                            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary mb-1.5">
                              {post.category || 'Umum'}{post.subcategory ? ` · ${post.subcategory}` : ''}{post.status === 'draft' ? ' · Draft' : ''}{post.is_pinned ? ' · Pinned' : ''}
                            </p>
                            <Link to={postPath(post)} className="block">
                              <h3 className="text-lg md:text-[21px] font-bold leading-snug tracking-tight text-foreground group-hover:text-primary transition-colors">
                                <HighlightText text={post.title} query={debouncedSearchQuery} />
                              </h3>
                            </Link>
                            <p className="text-muted-foreground text-sm leading-relaxed mt-1.5 line-clamp-2">
                              <HighlightText text={post.excerpt || post.content.substring(0, 160) + '...'} query={debouncedSearchQuery} />
                            </p>
                            <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                              <span className="md:hidden">{format(new Date(post.created_at), 'MMM d, yyyy')} · {calculateReadingTime(post.content)} min</span>
                              <span className="hidden md:inline-flex items-center gap-1"><Eye size={13} aria-hidden="true" /> {post.view_count || 0}</span>
                              <span className="hidden md:inline-flex items-center gap-1"><Heart size={13} aria-hidden="true" /> {post.likes || 0}</span>
                              {renderPostActions(post)}
                            </div>
                          </div>
                          <Link to={postPath(post)} aria-label={`Read ${post.title}`}
                            className="text-muted-foreground group-hover:text-primary transition-colors pt-1">
                            <ArrowUpRight size={19} aria-hidden="true" />
                          </Link>
                        </article>
                      ))}
                    </div>
                  </>
                )}
            </div>
        </div>

        <aside className="min-w-0 space-y-10 lg:pt-2" aria-label="Sidebar">
            {lastRead && (
                <section className="border border-border rounded-[1.5rem] p-5" aria-label="Continue reading">
                    <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary mb-3">Continue reading</h3>
                    <Link to={`/post/${lastRead.slug}`} className="font-bold text-foreground leading-snug hover:text-primary transition-colors line-clamp-2">
                        {lastRead.title}
                    </Link>
                    <div className="h-[5px] bg-secondary rounded-full mt-4 mb-2 overflow-hidden" aria-hidden="true">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${Math.min(100, Math.max(0, lastRead.progress))}%` }} />
                    </div>
                    <p className="text-[13px] text-muted-foreground">{Math.round(lastRead.progress)}% read</p>
                </section>
            )}

            {topicCounts.length > 0 && (
                <section id="topics" className="scroll-mt-28" aria-label="Topics">
                    <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground mb-2">Topics</h3>
                    {topicCounts.map(([topic, count]) => (
                        <button key={topic} onClick={() => setActiveTab(activeTab === topic ? 'All' : topic)}
                            className={cn("w-full flex items-center justify-between py-2.5 border-b border-border text-[15px] text-left transition-colors",
                                activeTab === topic ? "text-primary font-bold" : "text-foreground hover:text-primary")}>
                            <span>{topic}</span>
                            <span className="text-muted-foreground text-sm">{count}</span>
                        </button>
                    ))}
                </section>
            )}

            {seriesList.length > 0 && (
                <section id="series" className="scroll-mt-28" aria-label="Series">
                    <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground mb-2">Series</h3>
                    {seriesList.map(([name, count]) => (
                        <button key={name} onClick={() => setActiveTab(activeTab === name ? 'All' : name)}
                            className={cn("w-full text-left border border-border rounded-[1.25rem] p-4 mb-3 transition-colors hover:border-primary/60",
                                activeTab === name && "border-primary")}>
                            <span className="block font-bold text-foreground leading-snug">{name}</span>
                            <span className="block text-[13px] text-muted-foreground mt-1">{count} entries</span>
                        </button>
                    ))}
                </section>
            )}

            {mostRead.length > 0 && (
                <section aria-label="Most read">
                    <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground mb-2">Most read</h3>
                    {mostRead.map(post => (
                        <Link key={post.id} to={postPath(post)}
                            className="flex items-start justify-between gap-3 py-2.5 border-b border-border text-[15px] text-foreground hover:text-primary transition-colors">
                            <span className="line-clamp-2">{post.title}</span>
                            <span className="flex items-center gap-1 text-[13px] text-muted-foreground shrink-0 pt-0.5">
                                <Eye size={13} aria-hidden="true" /> {post.view_count || 0}
                            </span>
                        </Link>
                    ))}
                </section>
            )}

            {isAdmin && (
                <section className="bg-primary/10 border border-primary/20 rounded-[1.5rem] p-5" aria-label="Admin overview">
                    <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary mb-4">Admin overview</h3>
                    <div className="space-y-2 text-sm">
                        <div className="flex items-center justify-between bg-card/80 px-4 py-3 rounded-xl border border-border/50">
                            <span className="text-muted-foreground">Drafts</span>
                            <span className="font-bold text-orange-500">{stats.drafts}</span>
                        </div>
                        <div className="flex items-center justify-between bg-card/80 px-4 py-3 rounded-xl border border-border/50">
                            <span className="text-muted-foreground">Visitors today</span>
                            <span className="font-bold text-foreground">{siteVisits}</span>
                        </div>
                        <div className="flex items-center justify-between bg-card/80 px-4 py-3 rounded-xl border border-border/50">
                            <span className="text-muted-foreground">Total reads</span>
                            <span className="font-bold text-foreground">{totalViews}</span>
                        </div>
                        <div className="flex items-center justify-between bg-card/80 px-4 py-3 rounded-xl border border-border/50">
                            <span className="text-muted-foreground">Appreciations</span>
                            <span className="font-bold text-foreground">{totalLikes}</span>
                        </div>
                    </div>
                </section>
            )}
        </aside>
      </div>

      <BookmarksList
        bookmarks={bookmarks}
        onRemove={removeBookmark}
        onClear={clearBookmarks}
        isOpen={showBookmarks}
        onClose={() => setShowBookmarks(false)}
      />
    </div>
  );
}
