import React, { useEffect, useState, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase, type Post } from '../lib/supabase';
import { format } from 'date-fns';
import { ArrowLeft, Edit3, Clock, Share2, Heart, Link as LinkIcon, Twitter, Linkedin, MessageCircle, Download, ImageIcon, X, Loader2, Feather, Send, Moon, Sun, RefreshCw, Maximize, Smartphone, Square, Layout, MousePointerClick, TextCursorInput, Globe, Microscope, Book, MessageSquareQuote, FileText, Pin, Maximize2, Minimize2, ShieldCheck, Lock, Eye, Share, Facebook, Mail, Layers, Quote, Plus, Trash2, Bookmark } from 'lucide-react';
import { calculateReadingTime } from '../lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { MarkdownRenderer } from '../components/MarkdownRenderer';
import { useToast } from '../components/ui/Toast';
import { cn } from '../lib/utils';
import { useLanguage } from '../lib/language';
import { captureShareCard, saveCardImages } from '../lib/shareCard';
import { slugify, postPath, isUuid } from '../lib/slug';
import { saveLastRead } from '../lib/reading';
import { 
  useBookmarks, 
  useContentStats, 
  useReadingProgress 
} from '../hooks';
import {
  ReadingProgress,
  ReadingProgressIndicator,
  ContentStats,
  BookmarkButton,
  BookmarksList,
  EnhancedTableOfContents,
  ShareButtons,
  BackToTop,
  BookmarkIcon
} from '../components/ui';

type AspectRatio = 'auto' | 'portrait' | 'square' | 'story';
type CardTheme = 'dark' | 'light';
type ShareMode = 'single' | 'carousel';

export default function PostView() {
  const { id } = useParams();
  const [post, setPost] = useState<Post | null>(null);
  const [relatedPosts, setRelatedPosts] = useState<Post[]>([]);
  const [backlinks, setBacklinks] = useState<Post[]>([]);
  const [canEdit, setCanEdit] = useState(false);
  const [showShareMenu, setShowShareMenu] = useState(false);
  const [showVisualShare, setShowVisualShare] = useState(false);
  const [generatingImage, setGeneratingImage] = useState(false);
  const [liked, setLiked] = useState(false);
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [showBookmarks, setShowBookmarks] = useState(false);
  
  const [shareMode, setShareMode] = useState<ShareMode>('single');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('auto');
  const [cardTheme, setCardTheme] = useState<CardTheme>('light'); 
  const [customExcerpt, setCustomExcerpt] = useState('');
  const [slides, setSlides] = useState<string[]>([]);
  const [isSelectingText, setIsSelectingText] = useState(false);
  
  const { toast } = useToast();
  const { t } = useLanguage();
  
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const { progress } = useReadingProgress();
  
  const singleCardRef = useRef<HTMLDivElement>(null);
  const carouselRefs = useRef<(HTMLDivElement | null)[]>([]);

  const contentStats = useContentStats(post?.content || '');
  const readingTime = contentStats.readingTime;

  useEffect(() => {
    const fetchPost = async () => {
      if (!id) return;

      let resolvedId = id;
      if (!isUuid(id)) {
        const { data: candidates } = await supabase
          .from('posts').select('id, title').eq('is_public', true);
        const match = (candidates || []).find(c => slugify(c.title) === id);
        if (!match) { setPost(null); return; }
        resolvedId = match.id;
      }

      let clientId = localStorage.getItem('khaliq_client_id');
      if (!clientId) {
        clientId = Math.random().toString(36).substring(2) + Date.now().toString(36);
        localStorage.setItem('khaliq_client_id', clientId);
      }

      const { data: likeData } = await supabase
        .from('post_likes_log')
        .select('id')
        .eq('post_id', resolvedId)
        .eq('client_id', clientId)
        .single();

      if (likeData) setLiked(true);

      const viewedKey = `viewed_post_${resolvedId}`;
      if (!sessionStorage.getItem(viewedKey)) {
        await supabase.rpc('increment_view_count', { post_id: resolvedId });
        sessionStorage.setItem(viewedKey, 'true');
      }

      const { data } = await supabase.from('posts').select('*').eq('id', resolvedId).single();

      if (data) {
        setPost(data);
        setCustomExcerpt(data.excerpt || data.content.substring(0, 120).replace(/[#*`]/g, '') + "...");

        document.title = `${data.title} | Bias Fajar Khaliq`;

        const metaDesc = document.querySelector('meta[name="description"]');
        if (metaDesc) metaDesc.setAttribute("content", data.excerpt || "A digital archive of notes, research, and discussions.");

        const ogTitle = document.querySelector('meta[property="og:title"]');
        if (ogTitle) ogTitle.setAttribute("content", data.title);

        const ogDesc = document.querySelector('meta[property="og:description"]');
        if (ogDesc) ogDesc.setAttribute("content", data.excerpt || "A digital archive of notes, research, and discussions.");

        const ogUrl = document.querySelector('meta[property="og:url"]');
        if (ogUrl) ogUrl.setAttribute("content", `${window.location.origin}${postPath(data)}`);

        if (data.category) {
            const { data: related } = await supabase
                .from('posts')
                .select('id, title, category, created_at')
                .eq('category', data.category)
                .neq('id', resolvedId)
                .eq('is_public', true)
                .limit(3);
            if (related) setRelatedPosts(related as Post[]);
        }

        const mention = data.title.replace(/[%_,()]/g, ' ').trim();
        if (mention.length >= 4) {
            const { data: mentions } = await supabase
                .from('posts')
                .select('id, title, category, created_at')
                .ilike('content', `%${mention}%`)
                .neq('id', resolvedId)
                .eq('is_public', true)
                .limit(5);
            if (mentions) setBacklinks(mentions as Post[]);
        }
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (user) setCanEdit(true);
    };
    fetchPost();

    return () => { 
        document.title = 'Bias Fajar Khaliq | Digital Garden & Repository'; 
    }
  }, [id]);

  useEffect(() => {
      if (post && slides.length === 0) {
          const paragraphs = post.content
              .split(/\n\n+/)
              .map(p => p.replace(/!\[.*?\]\(.*?\)/g, '') 
                         .replace(/\[(.*?)\]\(.*?\)/g, '$1') 
                         .replace(/[#*`_~>]/g, '') 
                         .replace(/<[^>]*>/g, '') 
                         .replace(/-\s/g, '• ') 
                         .trim()
              )
              .filter(p => p.length > 0);
          
          setSlides(paragraphs.length > 0 ? paragraphs : ['']);
      }
  }, [post, slides.length]);

  const lastSavedProgress = useRef(-1);
  useEffect(() => {
    if (post && Math.abs(progress - lastSavedProgress.current) >= 1) {
      lastSavedProgress.current = progress;
      saveLastRead({ id: post.id, title: post.title, slug: slugify(post.title), progress: Math.round(progress) });
    }
  }, [post, progress]);

  const getShareUrl = () => {
    if (!post) return window.location.href;
    return `${window.location.origin}${postPath(post)}`;
  };

  const handleDeviceShare = async () => {
    const shareUrl = getShareUrl();
    if (navigator.share) {
      try {
        await navigator.share({
          title: post?.title,
          text: post?.excerpt || 'Check out this post from Khaliq Repository',
          url: shareUrl,
        });
        toast(t('post.sharedSuccess'), "success");
      } catch (error) {
        console.log('Error sharing:', error);
      }
    } else {
      toast("Fitur share bawaan tidak didukung di perangkat ini", "info");
    }
    setShowShareMenu(false);
  };

  const copyToClipboard = () => {
    const shareUrl = getShareUrl();
    navigator.clipboard.writeText(shareUrl);
    toast(t('post.linkCopied'), "success");
    setShowShareMenu(false);
  };

  const shareToSocial = (platform: 'whatsapp' | 'twitter' | 'linkedin' | 'telegram' | 'facebook' | 'email') => {
    const shareUrl = getShareUrl();
    const url = encodeURIComponent(shareUrl);
    const text = encodeURIComponent(post?.title || '');
    let finalLink = '';

    switch (platform) {
        case 'whatsapp': finalLink = `https://wa.me/?text=${text}%20${url}`; break;
        case 'twitter': finalLink = `https://twitter.com/intent/tweet?text=${text}&url=${url}`; break;
        case 'linkedin': finalLink = `https://www.linkedin.com/sharing/share-offsite/?url=${url}`; break;
        case 'telegram': finalLink = `https://t.me/share/url?url=${url}&text=${text}`; break;
        case 'facebook': finalLink = `https://www.facebook.com/sharer/sharer.php?u=${url}`; break;
        case 'email': finalLink = `mailto:?subject=${text}&body=${url}`; break;
    }
    
    window.open(finalLink, '_blank');
    setShowShareMenu(false);
  };

  const handleLike = async () => {
    if (!id) return;
    const clientId = localStorage.getItem('khaliq_client_id') || 'unknown';
    const newLikedState = !liked;
    setLiked(newLikedState);
    if (post) {
        setPost({ ...post, likes: Math.max(0, (post.likes || 0) + (newLikedState ? 1 : -1)) });
    }

    try { 
        await supabase.rpc('toggle_like', { p_id: post?.id || id, c_id: clientId }); 
    } catch (error) { 
        console.error(error); 
        setLiked(!newLikedState);
        if (post) setPost({ ...post, likes: Math.max(0, (post.likes || 0) + (newLikedState ? -1 : 1)) });
    }
  };

  const toggleVisibility = async () => {
    if (!post || !id) return;
    const newStatus = !post.is_public;
    try {
        const { error } = await supabase.from('posts').update({ is_public: newStatus }).eq('id', post.id);
        if (error) throw error;
        setPost({ ...post, is_public: newStatus });
        toast(`Postingan sekarang ${newStatus ? 'Publik' : 'Pribadi'}`, "success");
    } catch (error) {
        toast("Gagal mengubah visibilitas", "error");
    }
  };

  const generateImageBlob = async (element: HTMLElement): Promise<Blob | null> =>
    captureShareCard(element, aspectRatio);

  const handleDownloadSingle = async () => {
    if (!singleCardRef.current) return;
    setGeneratingImage(true);
    try {
        const blob = await generateImageBlob(singleCardRef.current);
        if (!blob) throw new Error("Failed to generate blob");

        await saveCardImages([{ blob, filename: `khaliq-repo-${post?.title.slice(0, 20).replace(/\s+/g, '-')}.png` }]);
        toast("Image saved successfully", "success");
    } catch (error) {
        console.error("Image generation failed", error);
        toast("Failed to generate image", "error");
    } finally {
        setGeneratingImage(false);
    }
  };

  const handleDownloadCarousel = async () => {
      setGeneratingImage(true);
      try {
          const validRefs = carouselRefs.current.filter(ref => ref !== null);
          const files: { blob: Blob; filename: string }[] = [];
          for (let i = 0; i < validRefs.length; i++) {
              const el = validRefs[i];
              if (!el) continue;
              const blob = await generateImageBlob(el);
              if (blob) files.push({ blob, filename: `khaliq-repo-slide-${i + 1}.png` });
          }
          if (files.length === 0) throw new Error("Failed to generate slides");
          await saveCardImages(files);
          toast("All slides saved successfully", "success");
      } catch (error) {
          console.error("Carousel generation failed", error);
          toast("Failed to generate carousel", "error");
      } finally {
          setGeneratingImage(false);
      }
  };

  const handleSmartShare = async () => {
    if (!post || !singleCardRef.current) return;
    setGeneratingImage(true);
    try {
        const blob = await generateImageBlob(singleCardRef.current);
        if (!blob) throw new Error("Failed to generate blob");

        const file = new File([blob], `khaliq-repo-${post.id}.png`, { type: 'image/png' });
        const shareData = {
            title: post.title,
            text: `${post.title}\n\nRead more at:`,
            url: getShareUrl(),
            files: [file]
        };

        if (navigator.canShare && navigator.canShare(shareData)) {
            await navigator.share(shareData);
            toast("Shared successfully", "success");
        } else {
            handleDeviceShare();
        }
    } catch (error) {
        console.error("Smart share failed", error);
        handleDeviceShare();
    } finally {
        setGeneratingImage(false);
    }
  };

  const startSelectionMode = () => {
    setShowVisualShare(false);
    setShowShareMenu(false);
    setIsSelectingText(true);
  };

  const captureSelection = () => {
    const selection = window.getSelection()?.toString().trim();
    if (selection) {
        if (shareMode === 'single') {
            setCustomExcerpt(selection);
            toast("Selection captured!", "success");
        } else {
            setSlides(prev => [...prev, selection]);
            toast("Selection added as new slide!", "success");
        }
    } else {
        toast("No text selected.", "info");
    }
    setIsSelectingText(false);
    setShowVisualShare(true);
  };

  const cancelSelection = () => {
    setIsSelectingText(false);
    setShowVisualShare(true);
  };

  const handleTextareaInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      e.target.style.height = 'auto';
      e.target.style.height = `${e.target.scrollHeight}px`;
  };

  const getCategoryIcon = (category?: string) => {
    switch(category) {
        case 'Penelitian': return Microscope;
        case 'Catatan': return Book;
        case 'Bahasan': return MessageSquareQuote;
        default: return FileText;
    }
  };
  
  const BackgroundIcon = getCategoryIcon(post?.category);

  const handleBookmarkToggle = () => {
    if (!post) return;
    const wasBookmarked = isBookmarked(post.id);
    toggleBookmark({
      id: post.id,
      title: post.title,
      excerpt: post.excerpt,
      category: post.category
    });
    
    if (wasBookmarked) {
      toast("Removed from bookmarks", "info");
    } else {
      toast("Added to bookmarks", "success");
    }
  };

  carouselRefs.current = new Array(slides.length + 2).fill(null);

  if (!post) return (
    <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin w-12 h-12 border-t-4 border-primary rounded-full"></div>
    </div>
  );

  const postIsBookmarked = isBookmarked(post.id);

  return (
    <>
      <ReadingProgress progress={progress} />
      
      <div className="min-h-screen pt-28 lg:pt-14 px-5 md:px-7 max-w-[1240px] mx-auto pb-48 md:pb-40">
        <Link to="/repo" className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary mb-8 transition-colors group text-sm font-bold bg-secondary px-5 py-2.5 rounded-full no-print border border-border">
          <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" /> {t('post.back')}
        </Link>

        <div className={cn("grid grid-cols-1 gap-10 transition-all duration-500", isFocusMode ? "max-w-[680px] mx-auto" : "lg:grid-cols-[minmax(0,680px)_minmax(0,1fr)] lg:justify-center")}>
            
            <article className={cn("transition-all duration-500 animate-in fade-in slide-in-from-bottom-4", "min-w-0 max-w-[680px] w-full mx-auto lg:mx-0")}>
                <header className="mb-12 relative">
                    
                    <div className="flex flex-wrap items-center gap-2 mb-6 no-print">
                        {post.is_pinned && (
                            <span className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 border border-primary/20 rounded-full text-[10px] font-bold text-primary uppercase tracking-wider">
                                <Pin size={12} className="fill-current" /> Pinned
                            </span>
                        )}
                        <span className="text-xs font-bold uppercase tracking-wider text-primary px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20">
                            {post.category || 'General'}
                        </span>
                        {post.subcategory && (
                            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground px-4 py-1.5 rounded-full bg-secondary border border-border">
                                {post.subcategory}
                            </span>
                        )}
                    </div>

                    <h1 className="text-[32px] md:text-[40px] font-bold text-foreground leading-[1.12] mb-6 relative tracking-tight">
                        <span className="relative z-10">{post.title}</span>
                    </h1>
                    
                    {post.is_pinned && post.summary && (
                        <div className="mb-8 pl-5 border-l-4 border-primary/40">
                            <p className="text-[17px] text-muted-foreground leading-[1.7]">
                                "{post.summary}"
                            </p>
                        </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground border-b border-border pb-8 mt-6">
                        <div className="flex items-center gap-3 bg-secondary px-4 py-2 rounded-full border border-border">
                            <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-xs">B</div>
                            <span className="font-bold text-foreground">Bias Fajar Khaliq</span>
                        </div>
                        <span className="flex items-center gap-2 bg-secondary px-4 py-2 rounded-full border border-border">
                            <Clock size={14} /> {format(new Date(post.created_at), 'MMM d, yyyy')}
                        </span>
                        <span className="flex items-center gap-2 bg-secondary px-4 py-2 rounded-full border border-border">
                            <Book size={14} /> {readingTime} {t('post.readTime')}
                        </span>
                    </div>

                </header>

                <div className="min-h-[300px] mb-16 text-[17px] leading-[1.8]">
                    <MarkdownRenderer content={post.content} />
                </div>

                <div className="mt-12 pt-8 border-t border-border no-print">
                  <h3 className="text-sm font-bold text-foreground uppercase tracking-wider mb-4">Share this post</h3>
                  <ShareButtons 
                    url={getShareUrl()} 
                    title={post.title} 
                    excerpt={post.excerpt}
                    variant="compact"
                  />
                </div>
            </article>

            <aside className={cn("space-y-8 no-print transition-all duration-500", isFocusMode ? "hidden opacity-0" : "min-w-0 max-w-[340px] w-full opacity-100")}>
                <div className="sticky top-28 space-y-8">
                    
                    {canEdit && (
                        <div className="bg-primary/10 border border-primary/20 rounded-[2rem] p-6 shadow-sm">
                            <h3 className="text-sm font-bold text-primary uppercase tracking-wider mb-4 flex items-center gap-2">
                                <ShieldCheck size={18} /> Admin Insights
                            </h3>
                            <div className="grid grid-cols-2 gap-4 mb-6">
                                <div className="bg-card/80 backdrop-blur-sm rounded-[1.5rem] p-4 text-center border border-border/50 shadow-sm">
                                    <Eye size={20} className="mx-auto mb-2 text-muted-foreground" />
                                    <p className="text-2xl font-bold text-foreground">{post.view_count}</p>
                                    <p className="text-[10px] uppercase text-muted-foreground font-bold">Views</p>
                                </div>
                                <div className="bg-card/80 backdrop-blur-sm rounded-[1.5rem] p-4 text-center border border-border/50 shadow-sm">
                                    <Heart size={20} className="mx-auto mb-2 text-muted-foreground" />
                                    <p className="text-2xl font-bold text-foreground">{post.likes}</p>
                                    <p className="text-[10px] uppercase text-muted-foreground font-bold">Likes</p>
                                </div>
                            </div>
                            <button
                                onClick={toggleVisibility}
                                className={cn(
                                    "w-full py-3.5 rounded-full font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-sm",
                                    post.is_public
                                        ? "bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20 border border-emerald-500/20"
                                        : "bg-orange-500/10 text-orange-600 hover:bg-orange-500/20 border border-orange-500/20"
                                )}
                            >
                                {post.is_public ? <Globe size={16} /> : <Lock size={16} />}
                                {post.is_public ? "Status: Publik" : "Status: Pribadi"}
                            </button>
                        </div>
                    )}

                    <EnhancedTableOfContents content={post.content} />

                    {backlinks.length > 0 && (
                        <div className="bg-card border border-border rounded-[1.5rem] p-6 shadow-sm">
                            <h3 className="text-[11px] font-bold text-muted-foreground uppercase tracking-[0.16em] mb-3">Mentioned in</h3>
                            <div>
                                {backlinks.map(linked => (
                                    <Link key={linked.id} to={postPath(linked)} className="block py-2.5 border-b border-border last:border-0 group">
                                        <h4 className="font-semibold text-foreground text-[15px] leading-snug group-hover:text-primary transition-colors line-clamp-2">{linked.title}</h4>
                                        <p className="text-xs text-muted-foreground mt-1">{linked.category || 'Umum'} · {format(new Date(linked.created_at), 'MMM d, yyyy')}</p>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    )}

                    {relatedPosts.length > 0 && (
                        <div className="bg-card border border-border rounded-[2rem] p-6 shadow-sm">
                            <h3 className="text-sm font-bold text-foreground uppercase tracking-wider mb-4">{t('post.related')}</h3>
                            <div className="space-y-3">
                                {relatedPosts.map(related => (
                                    <Link key={related.id} to={postPath(related)} className="block p-4 rounded-[1.5rem] bg-secondary hover:bg-border/50 border border-transparent transition-all group">
                                        <h4 className="font-bold text-foreground text-sm group-hover:text-primary transition-colors line-clamp-2">{related.title}</h4>
                                        <p className="text-xs text-muted-foreground mt-2">{format(new Date(related.created_at), 'MMM d')}</p>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </aside>
        </div>

        <AnimatePresence>
            {!isSelectingText && (
                <div className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] md:bottom-10 inset-x-0 z-[80] flex justify-center pointer-events-none px-4 no-print">
                    <motion.div 
                        initial={{ y: 100, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: 100, opacity: 0 }}
                        transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                        className="pointer-events-auto flex items-center gap-1 md:gap-2 p-2 bg-card/80 backdrop-blur-xl border border-border/50 rounded-full shadow-md max-w-full overflow-x-auto no-scrollbar"
                    >
                        <button 
                            onClick={handleLike} 
                            className={cn(
                                "flex items-center gap-2 px-4 md:px-6 py-3 rounded-full transition-all text-sm font-bold shrink-0",
                                liked ? "bg-red-500/10 text-red-500" : "hover:bg-secondary/80 text-muted-foreground hover:text-red-500"
                            )}
                        >
                            <Heart size={20} className={cn(liked && "fill-current")} />
                            <span>{post.likes}</span>
                        </button>
                        
                        <BookmarkIcon
                          isBookmarked={postIsBookmarked}
                          onClick={handleBookmarkToggle}
                          size={20}
                        />
                        
                        <div className="w-px h-6 bg-border mx-1 shrink-0" />
                        
                        <button 
                            onClick={() => setShowShareMenu(!showShareMenu)} 
                            className={cn(
                                "p-3 rounded-full transition-colors shrink-0",
                                showShareMenu ? "bg-primary text-primary-foreground" : "hover:bg-secondary/80 text-muted-foreground"
                            )}
                        >
                            <Share2 size={20} />
                        </button>

                        <button 
                            onClick={() => setIsFocusMode(!isFocusMode)} 
                            className={cn(
                                "p-3 rounded-full transition-colors shrink-0", 
                                isFocusMode ? "bg-primary text-primary-foreground" : "hover:bg-secondary/80 text-muted-foreground"
                            )}
                        >
                            {isFocusMode ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
                        </button>

                        {canEdit && (
                            <>
                                <div className="w-px h-6 bg-border mx-1 shrink-0" />
                                <Link 
                                    to={`/editor/${post.id}`} 
                                    className="p-3 rounded-full hover:bg-secondary/80 transition-colors text-muted-foreground shrink-0"
                                >
                                    <Edit3 size={20} />
                                </Link>
                            </>
                        )}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>

        <BookmarksList
          bookmarks={[]}
          onRemove={() => {}}
          onClear={() => {}}
          isOpen={showBookmarks}
          onClose={() => setShowBookmarks(false)}
        />

        <AnimatePresence>
            {showShareMenu && (
                <>
                    <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[85] bg-background/60 backdrop-blur-md transition-all" 
                        onClick={() => setShowShareMenu(false)} 
                    />
                    
                    <div className="fixed bottom-[calc(6rem+env(safe-area-inset-bottom))] md:bottom-28 inset-x-0 z-[90] flex justify-center pointer-events-none px-4">
                        <motion.div 
                            initial={{ opacity: 0, y: 20, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 20, scale: 0.95 }}
                            transition={{ type: "spring", bounce: 0.2, duration: 0.5 }}
                            className="pointer-events-auto w-72 max-w-full bg-card/90 backdrop-blur-xl border border-border/50 rounded-[2rem] shadow-xl p-3 origin-bottom"
                        >
                            <div className="space-y-2 mb-3">
                                <button 
                                    onClick={() => { setShowVisualShare(true); setShowShareMenu(false); }} 
                                    className="w-full flex items-center justify-between px-4 py-3.5 bg-primary/10 hover:bg-primary/20 rounded-[1.2rem] text-sm font-bold text-primary transition-colors"
                                >
                                    <span className="flex items-center gap-3"><ImageIcon size={18} /> {t('post.visualShare')}</span>
                                    <ArrowLeft size={14} className="rotate-135" />
                                </button>
                                
                                <button 
                                    onClick={handleDeviceShare} 
                                    className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-secondary/80 rounded-[1.2rem] text-sm font-bold text-foreground transition-colors"
                                >
                                    <Share size={18} className="text-muted-foreground" /> Share via Device
                                </button>
                            </div>

                            <div className="h-px bg-border/50 my-2"></div>

                            <div className="grid grid-cols-4 gap-2 mb-2">
                                <button onClick={() => shareToSocial('whatsapp')} className="flex flex-col items-center gap-1.5 p-2.5 hover:bg-secondary/80 rounded-xl transition-colors">
                                    <MessageCircle size={22} className="text-green-500" />
                                    <span className="text-[10px] font-medium text-muted-foreground">WA</span>
                                </button>
                                <button onClick={() => shareToSocial('telegram')} className="flex flex-col items-center gap-1.5 p-2.5 hover:bg-secondary/80 rounded-xl transition-colors">
                                    <Send size={22} className="text-blue-500" />
                                    <span className="text-[10px] font-medium text-muted-foreground">Telegram</span>
                                </button>
                                <button onClick={() => shareToSocial('twitter')} className="flex flex-col items-center gap-1.5 p-2.5 hover:bg-secondary/80 rounded-xl transition-colors">
                                    <Twitter size={22} className="text-foreground" />
                                    <span className="text-[10px] font-medium text-muted-foreground">X</span>
                                </button>
                                <button onClick={() => shareToSocial('facebook')} className="flex flex-col items-center gap-1.5 p-2.5 hover:bg-secondary/80 rounded-xl transition-colors">
                                    <Facebook size={22} className="text-blue-600" />
                                    <span className="text-[10px] font-medium text-muted-foreground">FB</span>
                                </button>
                                <button onClick={() => shareToSocial('linkedin')} className="flex flex-col items-center gap-1.5 p-2.5 hover:bg-secondary/80 rounded-xl transition-colors">
                                    <Linkedin size={22} className="text-blue-700" />
                                    <span className="text-[10px] font-medium text-muted-foreground">LinkedIn</span>
                                </button>
                                <button onClick={() => shareToSocial('email')} className="flex flex-col items-center gap-1.5 p-2.5 hover:bg-secondary/80 rounded-xl transition-colors">
                                    <Mail size={22} className="text-orange-500" />
                                    <span className="text-[10px] font-medium text-muted-foreground">Email</span>
                                </button>
                            </div>

                            <div className="h-px bg-border/50 my-2"></div>
                            
                            <button onClick={copyToClipboard} className="w-full flex items-center justify-center gap-2 px-4 py-3 hover:bg-secondary/80 rounded-[1.2rem] text-sm font-bold text-foreground transition-colors">
                                <LinkIcon size={16} /> {t('post.copyLink')}
                            </button>
                        </motion.div>
                    </div>
                </>
            )}
        </AnimatePresence>

        <AnimatePresence>
            {isSelectingText && (
                <div className="fixed bottom-[calc(2rem+env(safe-area-inset-bottom))] md:bottom-10 inset-x-0 z-[100] flex justify-center pointer-events-none px-4">
                    <motion.div
                        initial={{ y: 100, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: 100, opacity: 0 }}
                        transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                        className="pointer-events-auto w-full max-w-md bg-foreground/95 backdrop-blur-md text-background rounded-full shadow-md p-2 pl-4 flex items-center justify-between border border-border/50 gap-3"
                    >
                        <div className="flex items-center gap-2 overflow-hidden">
                            <TextCursorInput size={18} className="text-primary shrink-0" />
                            <span className="text-xs md:text-sm font-bold truncate">{t('post.selectionInstruction')}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                            <button 
                                onClick={cancelSelection}
                                className="p-2.5 rounded-full hover:bg-background/20 transition-colors text-muted-foreground hover:text-background shrink-0"
                            >
                                <X size={16} />
                            </button>
                            <button 
                                onClick={captureSelection}
                                className="px-4 py-2.5 bg-primary text-primary-foreground rounded-full text-xs font-bold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                            >
                                {t('post.captureSelection')}
                            </button>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>

        <AnimatePresence>
            {showVisualShare && (
                <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="ios-modal fixed inset-0 z-[110] bg-background/95 backdrop-blur-sm flex items-start md:items-center justify-center overflow-y-auto"
                >
                    <div className="relative w-full max-w-4xl flex flex-col items-center my-auto py-8">
                        
                        <div className="flex bg-card/80 backdrop-blur-xl rounded-full p-1 border border-border/50 mb-6 shadow-sm">
                            <button 
                                onClick={() => setShareMode('single')}
                                className={cn("px-6 py-2.5 rounded-full text-sm font-bold transition-all flex items-center gap-2", shareMode === 'single' ? "bg-primary text-primary-foreground shadow-md" : "text-muted-foreground hover:text-foreground")}
                            >
                                <ImageIcon size={16} /> {t('post.singleQuote')}
                            </button>
                            <button 
                                onClick={() => setShareMode('carousel')}
                                className={cn("px-6 py-2.5 rounded-full text-sm font-bold transition-all flex items-center gap-2", shareMode === 'carousel' ? "bg-primary text-primary-foreground shadow-md" : "text-muted-foreground hover:text-foreground")}
                            >
                                <Layers size={16} /> {t('post.igCarousel')}
                            </button>
                        </div>

                        <div className="w-full max-w-3xl bg-card/90 backdrop-blur-xl border border-border/50 rounded-[2.5rem] p-6 mb-6 shadow-md space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                
                                <div className="space-y-6">
                                    <div className="space-y-3">
                                        <span className="text-xs font-bold uppercase text-muted-foreground flex items-center gap-2">
                                            <Maximize size={14} /> {t('post.cardSize')}
                                        </span>
                                        <div className="grid grid-cols-4 gap-2 bg-secondary/80 rounded-full p-1 border border-border/50">
                                            <button onClick={() => setAspectRatio('auto')} className={cn("py-2.5 rounded-full transition-all flex justify-center", aspectRatio === 'auto' ? "bg-card shadow-sm text-primary border border-border/50" : "text-muted-foreground hover:text-foreground")} title={t('post.sizes.auto')}>
                                                <Layout size={18} />
                                            </button>
                                            <button onClick={() => setAspectRatio('portrait')} className={cn("py-2.5 rounded-full transition-all flex justify-center", aspectRatio === 'portrait' ? "bg-card shadow-sm text-primary border border-border/50" : "text-muted-foreground hover:text-foreground")} title={t('post.sizes.portrait')}>
                                                <Smartphone size={18} />
                                            </button>
                                            <button onClick={() => setAspectRatio('square')} className={cn("py-2.5 rounded-full transition-all flex justify-center", aspectRatio === 'square' ? "bg-card shadow-sm text-primary border border-border/50" : "text-muted-foreground hover:text-foreground")} title={t('post.sizes.square')}>
                                                <Square size={18} />
                                            </button>
                                            <button onClick={() => setAspectRatio('story')} className={cn("py-2.5 rounded-full transition-all flex justify-center", aspectRatio === 'story' ? "bg-card shadow-sm text-primary border border-border/50" : "text-muted-foreground hover:text-foreground")} title={t('post.sizes.story')}>
                                                <Smartphone size={18} className="scale-y-110" />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="space-y-3">
                                        <span className="text-xs font-bold uppercase text-muted-foreground flex items-center gap-2">
                                            <Sun size={14} /> {t('post.cardTheme')}
                                        </span>
                                        <div className="flex bg-secondary/80 rounded-full p-1 gap-1 border border-border/50">
                                            <button 
                                                onClick={() => setCardTheme('dark')}
                                                className={cn("flex-1 py-2 rounded-full text-sm font-bold transition-all flex items-center justify-center gap-2", cardTheme === 'dark' ? "bg-card shadow-sm text-primary border border-border/50" : "text-muted-foreground hover:text-foreground")}
                                            >
                                                <Moon size={14} /> Dark
                                            </button>
                                            <button 
                                                onClick={() => setCardTheme('light')}
                                                className={cn("flex-1 py-2 rounded-full text-sm font-bold transition-all flex items-center justify-center gap-2", cardTheme === 'light' ? "bg-card shadow-sm text-primary border border-border/50" : "text-muted-foreground hover:text-foreground")}
                                            >
                                                <Sun size={14} /> Light
                                            </button>
                                        </div>
                                    </div>

                                    <button 
                                        onClick={startSelectionMode}
                                        className="w-full py-3 rounded-xl bg-primary/10 text-primary font-bold text-xs flex items-center justify-center gap-2 hover:bg-primary/20 transition-colors border border-primary/20"
                                    >
                                        <MousePointerClick size={14} /> Tambah dari Teks Artikel
                                    </button>
                                </div>

                                <div>
                                    {shareMode === 'single' ? (
                                        <div className="space-y-3 h-full flex flex-col">
                                            <div className="flex justify-between items-center">
                                                <span className="text-xs font-bold uppercase text-muted-foreground">{t('post.customizeText')}</span>
                                                <button 
                                                    onClick={() => setCustomExcerpt(post.excerpt || post.content.substring(0, 120))}
                                                    className="text-[10px] font-bold text-muted-foreground flex items-center gap-1 hover:text-foreground"
                                                >
                                                    <RefreshCw size={10} /> {t('post.reset')}
                                                </button>
                                            </div>
                                            <textarea 
                                                value={customExcerpt}
                                                onChange={(e) => {
                                                    setCustomExcerpt(e.target.value);
                                                    handleTextareaInput(e);
                                                }}
                                                onInput={handleTextareaInput}
                                                className="w-full flex-grow bg-secondary/80 border border-border/50 rounded-[1.5rem] p-4 text-sm focus:border-primary outline-none transition-all resize-none overflow-hidden"
                                                placeholder="Ketik teks kutipan di sini..."
                                                rows={4}
                                            />
                                        </div>
                                    ) : (
                                        <div className="space-y-3 h-full flex flex-col max-h-[400px]">
                                            <div className="flex justify-between items-center">
                                                <span className="text-xs font-bold uppercase text-muted-foreground">Editor Carousel</span>
                                                <span className="text-[10px] text-primary bg-primary/10 px-2 py-1 rounded-md border border-primary/20 font-bold">
                                                    {slides.length} Slide
                                                </span>
                                            </div>
                                            
                                            <div className="flex-grow overflow-y-auto space-y-3 pr-2 custom-scrollbar">
                                                <AnimatePresence>
                                                    {slides.map((slide, index) => (
                                                        <motion.div 
                                                            key={index}
                                                            initial={{ opacity: 0, scale: 0.95 }}
                                                            animate={{ opacity: 1, scale: 1 }}
                                                            exit={{ opacity: 0, scale: 0.95 }}
                                                            className="bg-secondary/50 border border-border/50 rounded-[1.5rem] p-4 relative group"
                                                        >
                                                            <div className="flex justify-between items-center mb-2">
                                                                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Slide {index + 1}</span>
                                                                <button 
                                                                    onClick={() => setSlides(slides.filter((_, i) => i !== index))}
                                                                    className="text-muted-foreground hover:text-destructive transition-colors p-1"
                                                                    title="Hapus Slide"
                                                                >
                                                                    <Trash2 size={14} />
                                                                </button>
                                                            </div>
                                                            <textarea
                                                                value={slide}
                                                                onChange={(e) => {
                                                                    const newSlides = [...slides];
                                                                    newSlides[index] = e.target.value;
                                                                    setSlides(newSlides);
                                                                    handleTextareaInput(e);
                                                                }}
                                                                onInput={handleTextareaInput}
                                                                className="w-full bg-transparent border-none outline-none text-sm resize-none overflow-hidden leading-relaxed"
                                                                rows={3}
                                                                placeholder="Isi teks slide di sini..."
                                                            />
                                                        </motion.div>
                                                    ))}
                                                </AnimatePresence>

                                                <button 
                                                    onClick={() => setSlides([...slides, ''])}
                                                    className="w-full py-4 rounded-[1.5rem] border border-dashed border-border text-muted-foreground hover:text-primary hover:border-primary/50 hover:bg-primary/5 transition-all text-sm font-bold flex items-center justify-center gap-2"
                                                >
                                                    <Plus size={16} /> Tambah Slide Baru
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {shareMode === 'single' ? (
                            <div className="w-full max-w-3xl flex justify-center mb-8">
                                <div ref={singleCardRef} style={{ backgroundColor: 'transparent' }}>
                                    <div 
                                        className={cn(
                                            "relative w-[min(380px,calc(100vw-3rem))] md:w-[600px] flex flex-col justify-between overflow-hidden transition-colors duration-300",
                                            aspectRatio === 'square' ? "aspect-square" : 
                                            aspectRatio === 'portrait' ? "aspect-[4/5]" : 
                                            aspectRatio === 'story' ? "aspect-[9/16]" : 
                                            "min-h-[500px] h-auto",
                                            cardTheme === 'dark' ? "bg-[#141414] text-[#E5E5E5]" : "bg-[#FAFAFA] text-[#1A1A1A]"
                                        )}
                                        style={{ 
                                            borderRadius: '32px',
                                            border: cardTheme === 'dark' ? '1px solid #2E2E2E' : '1px solid #E0E0E0',
                                            padding: '3rem',
                                            boxSizing: 'border-box'
                                        }}
                                    >
                                        <div className={cn("absolute inset-0", cardTheme === 'dark' ? "bg-[#141414]" : "bg-[#FAFAFA]")}></div>
                                        <div className="absolute top-1/2 right-0 -translate-y-1/2 translate-x-1/4 opacity-[0.03] pointer-events-none">
                                            <BackgroundIcon size={400} className={cn("rotate-[-10deg]", cardTheme === 'dark' ? "text-white" : "text-black")} />
                                        </div>
                                        
                                        <div className="relative z-10 flex items-center gap-4 mb-10">
                                            <div className={cn(
                                                "w-12 h-12 rounded-full border flex items-center justify-center shrink-0",
                                                cardTheme === 'dark' ? "border-[#C4B59D]/30 bg-[#C4B59D]/10 text-[#C4B59D]" : "border-[#A99370]/30 bg-[#A99370]/10 text-[#A99370]"
                                            )}>
                                                <Feather size={20} />
                                            </div>
                                            <div data-share-align className="flex flex-col justify-center gap-[3px]">
                                                <span className={cn("text-sm font-bold tracking-widest uppercase leading-none", cardTheme === 'dark' ? "text-[#E5E5E5]" : "text-[#1A1A1A]")} style={{ fontFamily: 'sans-serif' }}>
                                                    Khaliq Repository
                                                </span>
                                                <span className={cn("text-[10px] tracking-wider uppercase opacity-60 leading-none", cardTheme === 'dark' ? "text-[#E5E5E5]" : "text-[#1A1A1A]")} style={{ fontFamily: 'sans-serif' }}>
                                                    Digital Garden & Archive
                                                </span>
                                            </div>
                                        </div>

                                        <div className="relative z-10 flex-grow flex flex-col justify-center mb-10 w-full">
                                            <h2 className={cn(
                                                "text-[34px] font-bold tracking-tight mb-8 leading-[1.2]", 
                                                cardTheme === 'dark' ? "text-[#E5E5E5]" : "text-[#1A1A1A]"
                                            )} style={{ fontFamily: 'sans-serif', wordWrap: 'break-word' }}>
                                                {post.title}
                                            </h2>
                                            
                                            <div className="relative mt-2">
                                                <Quote size={32} className={cn(
                                                    "mb-4 opacity-40",
                                                    cardTheme === 'dark' ? "text-[#C4B59D]" : "text-[#A99370]"
                                                )} />
                                                <p className={cn(
                                                    "text-[22px] leading-[1.6] whitespace-pre-wrap font-medium", 
                                                    cardTheme === 'dark' ? "text-[#D4D4D4]" : "text-[#333333]"
                                                )} style={{ fontFamily: 'sans-serif' }}>
                                                    {customExcerpt}
                                                </p>
                                            </div>
                                        </div>

                                        <div className={cn(
                                            "relative z-10 pt-6 border-t flex items-center justify-between w-full", 
                                            cardTheme === 'dark' ? "border-[#2E2E2E]" : "border-[#E0E0E0]"
                                        )}>
                                            <div className="flex items-center gap-3">
                                                 <div className={cn(
                                                    "w-10 h-10 rounded-full flex items-center justify-center shrink-0",
                                                    cardTheme === 'dark' ? "bg-[#E5E5E5] text-[#141414]" : "bg-[#1A1A1A] text-[#FAFAFA]"
                                                 )}>
                                                    <Globe size={16} />
                                                 </div>
                                                 <span data-share-align className={cn("text-sm font-bold tracking-wide leading-none flex items-center h-10", cardTheme === 'dark' ? "text-[#E5E5E5]" : "text-[#1A1A1A]")} style={{ fontFamily: 'sans-serif' }}>
                                                    khaliq-repos.pages.dev
                                                 </span>
                                            </div>

                                            <div className="text-right">
                                                <p className={cn("text-xs uppercase tracking-wider opacity-60 mb-[5px] leading-none", cardTheme === 'dark' ? "text-[#E5E5E5]" : "text-[#1A1A1A]")} style={{ fontFamily: 'sans-serif' }}>
                                                    {format(new Date(post.created_at), 'MMMM d, yyyy')}
                                                </p>
                                                <p className={cn("text-sm font-bold leading-none", cardTheme === 'dark' ? "text-[#C4B59D]" : "text-[#A99370]")} style={{ fontFamily: 'sans-serif' }}>
                                                    {post.category || 'Bahasan'} - {readingTime} min read
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="w-full overflow-x-auto pb-8 no-scrollbar flex items-start gap-6 snap-x snap-mandatory px-4 md:px-0">
                                <div ref={(el) => { if (el) carouselRefs.current[0] = el; }} className="shrink-0 snap-center" style={{ backgroundColor: 'transparent' }}>
                                    <div 
                                        className={cn(
                                            "w-[min(340px,calc(100vw-3rem))] md:w-[400px] relative flex flex-col justify-between overflow-hidden",
                                            aspectRatio === 'square' ? "aspect-square" : 
                                            aspectRatio === 'portrait' ? "aspect-[4/5]" : 
                                            aspectRatio === 'story' ? "aspect-[9/16]" : 
                                            "min-h-[500px] h-auto",
                                            cardTheme === 'dark' ? "bg-[#141414] text-[#E5E5E5]" : "bg-[#FAFAFA] text-[#1A1A1A]"
                                        )}
                                        style={{ 
                                            borderRadius: '32px',
                                            border: cardTheme === 'dark' ? '1px solid #2E2E2E' : '1px solid #E0E0E0',
                                            padding: '3rem',
                                            boxSizing: 'border-box'
                                        }}
                                    >
                                        <div className={cn("absolute inset-0", cardTheme === 'dark' ? "bg-[#141414]" : "bg-[#FAFAFA]")}></div>
                                        <div className="absolute -bottom-10 -right-10 opacity-[0.05] pointer-events-none">
                                            <BackgroundIcon size={300} className={cn("rotate-[-15deg]", cardTheme === 'dark' ? "text-white" : "text-black")} />
                                        </div>
                                        
                                        <div className="relative z-10 w-full mb-12">
                                            <span className={cn(
                                                "inline-block px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider mb-8 border",
                                                cardTheme === 'dark' ? "border-[#C4B59D]/30 bg-[#C4B59D]/10 text-[#C4B59D]" : "border-[#A99370]/30 bg-[#A99370]/10 text-[#A99370]"
                                            )} style={{ fontFamily: 'sans-serif' }}>
                                                {post.category || 'General'}
                                            </span>
                                            <h2 className={cn(
                                                "text-[40px] font-bold tracking-tight leading-[1.2]", 
                                                cardTheme === 'dark' ? "text-[#E5E5E5]" : "text-[#1A1A1A]"
                                            )} style={{ fontFamily: 'sans-serif', wordWrap: 'break-word' }}>
                                                {post.title}
                                            </h2>
                                        </div>

                                        <div className="relative z-10 flex items-center gap-4 w-full mt-auto">
                                            <div className={cn(
                                                "w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg shrink-0",
                                                cardTheme === 'dark' ? "bg-[#E5E5E5] text-[#141414]" : "bg-[#1A1A1A] text-[#FAFAFA]"
                                            )}>
                                                B
                                            </div>
                                            <div data-share-align>
                                                <p className={cn("text-sm font-bold leading-none", cardTheme === 'dark' ? "text-[#E5E5E5]" : "text-[#1A1A1A]")} style={{ fontFamily: 'sans-serif' }}>Bias Fajar Khaliq</p>
                                                <p className={cn("text-xs opacity-60 mt-[5px] leading-none", cardTheme === 'dark' ? "text-[#E5E5E5]" : "text-[#1A1A1A]")} style={{ fontFamily: 'sans-serif' }}>{format(new Date(post.created_at), 'MMM d, yyyy')}</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {slides.map((slideText, index) => (
                                    <div key={index} ref={(el) => { if(el) carouselRefs.current[index + 1] = el; }} className="shrink-0 snap-center" style={{ backgroundColor: 'transparent' }}>
                                        <div 
                                            className={cn(
                                                "w-[min(340px,calc(100vw-3rem))] md:w-[400px] relative flex flex-col overflow-hidden",
                                                aspectRatio === 'square' ? "aspect-square" : 
                                                aspectRatio === 'portrait' ? "aspect-[4/5]" : 
                                                aspectRatio === 'story' ? "aspect-[9/16]" : 
                                                "min-h-[500px] h-auto",
                                                cardTheme === 'dark' ? "bg-[#141414] text-[#E5E5E5]" : "bg-[#FAFAFA] text-[#1A1A1A]"
                                            )}
                                            style={{ 
                                                borderRadius: '32px',
                                                border: cardTheme === 'dark' ? '1px solid #2E2E2E' : '1px solid #E0E0E0',
                                                padding: '3rem',
                                                boxSizing: 'border-box'
                                            }}
                                        >
                                            <div className={cn("absolute inset-0", cardTheme === 'dark' ? "bg-[#141414]" : "bg-[#FAFAFA]")}></div>
                                            
                                            <div className="relative z-10 flex-grow flex flex-col justify-center w-full mb-12">
                                                <p className={cn(
                                                    "text-[19px] leading-relaxed whitespace-pre-wrap", 
                                                    cardTheme === 'dark' ? "text-[#D4D4D4]" : "text-[#333333]"
                                                )} style={{ fontFamily: 'sans-serif' }}>
                                                    {slideText || "..."}
                                                </p>
                                            </div>

                                            <div className="relative z-10 pt-8 flex justify-between items-center opacity-40 w-full mt-auto">
                                                <Feather size={18} />
                                                <span className="text-[10px] font-bold tracking-widest" style={{ fontFamily: 'sans-serif' }}>{index + 1} / {slides.length}</span>
                                            </div>
                                        </div>
                                    </div>
                                ))}

                                <div ref={(el) => { if(el) carouselRefs.current[slides.length + 1] = el; }} className="shrink-0 snap-center" style={{ backgroundColor: 'transparent' }}>
                                    <div 
                                        className={cn(
                                            "w-[min(340px,calc(100vw-3rem))] md:w-[400px] relative flex flex-col justify-center items-center text-center overflow-hidden",
                                            aspectRatio === 'square' ? "aspect-square" : 
                                            aspectRatio === 'portrait' ? "aspect-[4/5]" : 
                                            aspectRatio === 'story' ? "aspect-[9/16]" : 
                                            "min-h-[500px] h-auto",
                                            cardTheme === 'dark' ? "bg-[#141414] text-[#E5E5E5]" : "bg-[#FAFAFA] text-[#1A1A1A]"
                                        )}
                                        style={{ 
                                            borderRadius: '32px',
                                            border: cardTheme === 'dark' ? '1px solid #2E2E2E' : '1px solid #E0E0E0',
                                            padding: '3rem',
                                            boxSizing: 'border-box'
                                        }}
                                    >
                                        <div className={cn("absolute inset-0", cardTheme === 'dark' ? "bg-[#141414]" : "bg-[#FAFAFA]")}></div>
                                        
                                        <div className="relative z-10 flex flex-col items-center w-full">
                                            <div className={cn(
                                                "w-20 h-20 rounded-full border-2 flex items-center justify-center mb-8",
                                                cardTheme === 'dark' ? "border-[#C4B59D] text-[#C4B59D]" : "border-[#A99370] text-[#A99370]"
                                            )}>
                                                <Feather size={32} />
                                            </div>
                                            <h3 className={cn("text-2xl font-bold mb-3", cardTheme === 'dark' ? "text-[#E5E5E5]" : "text-[#1A1A1A]")} style={{ fontFamily: 'sans-serif' }}>
                                                Read the full article
                                            </h3>
                                            <p className={cn("text-base mb-10 opacity-70", cardTheme === 'dark' ? "text-[#E5E5E5]" : "text-[#1A1A1A]")} style={{ fontFamily: 'sans-serif' }}>
                                                Explore more notes and research on the digital garden.
                                            </p>
                                            
                                            <div className={cn(
                                                "px-8 py-4 rounded-full text-sm font-bold leading-none flex items-center gap-3",
                                                cardTheme === 'dark' ? "bg-[#E5E5E5] text-[#141414]" : "bg-[#1A1A1A] text-[#FAFAFA]"
                                            )} style={{ fontFamily: 'sans-serif' }}>
                                                <Globe size={18} /> <span data-share-align>khaliq-repos.pages.dev</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="flex flex-col md:flex-row gap-4 w-full justify-center">
                            {shareMode === 'single' && (
                                <button 
                                    onClick={handleSmartShare}
                                    disabled={generatingImage}
                                    className="px-8 py-4 bg-primary text-primary-foreground font-bold rounded-full hover:opacity-90 transition-opacity flex items-center justify-center gap-3 text-sm"
                                >
                                    {generatingImage ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                                    Share Card & Link
                                </button>
                            )}
                            
                            <button 
                                onClick={shareMode === 'single' ? handleDownloadSingle : handleDownloadCarousel}
                                disabled={generatingImage}
                                className="px-8 py-4 bg-secondary/80 text-foreground font-bold rounded-full hover:bg-secondary transition-colors flex items-center justify-center gap-3 text-sm"
                            >
                                {generatingImage ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
                                {shareMode === 'single' ? t('post.downloadImage') : t('post.downloadAll')}
                            </button>

                            <button 
                                onClick={() => setShowVisualShare(false)}
                                className="px-8 py-4 bg-transparent border border-border/50 text-muted-foreground hover:text-foreground font-bold rounded-full hover:bg-secondary/80 transition-colors flex items-center justify-center gap-2 text-sm"
                            >
                                <X size={18} />
                                {t('post.close')}
                            </button>
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
      </div>

      <ReadingProgressIndicator progress={progress} />
      <BackToTop />
    </>
  );
}

function TableOfContents({ content }: { content: string }) {
    const headings = content.match(/^#{1,3} (.*$)/gim);
    
    if (!headings || headings.length === 0) {
        return <p className="text-sm text-muted-foreground italic">Tidak ada daftar isi.</p>;
    }

    return (
        <nav className="flex flex-col gap-3">
            {headings.map((heading, index) => {
                const level = heading.match(/^#+/)?.[0].length || 1;
                const text = heading.replace(/^#+ /, '');
                
                return (
                    <a 
                        key={index} 
                        href={`#`} 
                        onClick={(e) => {
                            e.preventDefault();
                            const elements = document.querySelectorAll('h1, h2, h3');
                            for (const el of elements) {
                                if (el.textContent === text) {
                                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                    break;
                                }
                            }
                        }}
                        className={cn(
                            "text-sm transition-colors hover:text-primary line-clamp-1 flex items-center gap-2",
                            level === 1 ? "font-bold text-foreground" : 
                            level === 2 ? "pl-4 text-muted-foreground" : 
                            "pl-8 text-muted-foreground/80 text-xs"
                        )}
                    >
                        {level === 1 && <div className="w-1.5 h-1.5 rounded-full bg-primary/50" />}
                        {level === 2 && <div className="w-1 h-1 rounded-full bg-border" />}
                        {text}
                    </a>
                );
            })}
        </nav>
    );
}
