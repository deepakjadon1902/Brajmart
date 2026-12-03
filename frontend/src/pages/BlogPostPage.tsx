import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { ScrollReveal } from '@/components/ui/ScrollReveal';
import { Calendar, Clock, ArrowLeft, Home } from 'lucide-react';
import { fetchAdminBlogBySlug, fetchBlogBySlug } from '@/lib/api';
import type { BlogPost } from '@/types/blog';
import { useAdminStore } from '@/store/adminStore';
import SEO from '@/components/seo/SEO';
import { useSettingsStore } from '@/store/settingsStore';
import { breadcrumbSchema } from '@/lib/seo';
import { cleanMetaText, DEFAULT_IMAGE, SITE_NAME, SITE_URL, absoluteUrl } from '@/lib/seo';
import { getInitialData } from '@/lib/initialData';
import { renderEditorialMarkdown } from '@/lib/blogContent';

const normalizeBlogSlug = (value?: string | null) => String(value || '')
  .toLowerCase()
  .trim()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/(^-|-$)+/g, '');

const formatDate = (value?: string | null) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const BlogPostPage = () => {
  const storeLogo = useSettingsStore((state) => state.settings.storeLogo);
  const { slug } = useParams();
  const routeSlug = normalizeBlogSlug(slug);
  const initialPost = getInitialData()?.blogs.find((item) => normalizeBlogSlug(item.slug) === routeSlug) || null;
  const apiSlug = initialPost?.slug || slug;
  const [post, setPost] = useState<BlogPost | null>(initialPost);
  const [loading, setLoading] = useState(!initialPost);
  const isAdminAuthenticated = useAdminStore((s) => s.isAdminAuthenticated);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        if (!apiSlug) {
          setPost(initialPost);
          return;
        }
        const data = isAdminAuthenticated
          ? await fetchAdminBlogBySlug(apiSlug)
          : await fetchBlogBySlug(apiSlug);
        if (!active) return;
        setPost((data as BlogPost) || null);
      } catch {
        if (!active) return;
        if (isAdminAuthenticated) {
          try {
            const fallback = await fetchBlogBySlug(apiSlug);
            if (!active) return;
            setPost((fallback as BlogPost) || null);
            return;
          } catch {
            if (!active) return;
          }
        }
        setPost(initialPost);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, [apiSlug, initialPost, isAdminAuthenticated]);

  const paragraphs = useMemo(() => {
    if (!post?.content) return [];
    return post.content
      .split(/\n\s*\n/g)
      .map((p) => p.trim())
      .filter(Boolean);
  }, [post?.content]);
  const bodyParagraphs = useMemo(() => {
    const excerpt = String(post?.excerpt || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!excerpt || !paragraphs.length || paragraphs[0].replace(/\s+/g, ' ').trim().toLowerCase() !== excerpt) return paragraphs;
    return paragraphs.slice(1);
  }, [paragraphs, post?.excerpt]);

  const postTitle = String(post?.title || '').trim();
  const plainContent = String(post?.content || '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`>#-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const description = cleanMetaText(
    String(post?.excerpt || plainContent || 'Read this article from the BrajMart blog.').trim(),
    160
  );
  const titleAlreadyBranded = /(?:\||-|—)\s*BrajMart$/i.test(postTitle);
  const seoTitle = cleanMetaText(
    titleAlreadyBranded ? postTitle : `${postTitle || 'Blog Post'} | ${SITE_NAME}`,
    120
  );
  const canonicalSlug = normalizeBlogSlug(post?.slug || slug);
  const path = canonicalSlug ? `/blog/${canonicalSlug}` : '/blog';
  const publishedDate = post?.publishedAt || '';
  const displayDate = formatDate(publishedDate);
  const author = String(post?.author || '').trim();
  const readTime = Number(post?.readTime || 0);

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title={seoTitle}
        description={description}
        image={post?.coverImage || DEFAULT_IMAGE}
        type="article"
        path={path}
        robots={!loading && !post ? 'noindex,follow' : 'index,follow'}
        schema={post ? [
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Blog', path: '/blog' },
            { name: post.title, path },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'BlogPosting',
            '@id': `${absoluteUrl(path)}#article`,
            headline: postTitle,
            description,
            image: post.coverImage ? [absoluteUrl(post.coverImage)] : undefined,
            datePublished: publishedDate || undefined,
            dateModified: post.updatedAt || undefined,
            author: author ? {
              '@type': author.toLowerCase() === 'brajmart team' ? 'Organization' : 'Person',
              name: author,
            } : undefined,
            publisher: {
              '@type': 'Organization',
              '@id': `${SITE_URL}/#organization`,
              name: SITE_NAME,
              url: SITE_URL,
              logo: { '@type': 'ImageObject', url: absoluteUrl(storeLogo || DEFAULT_IMAGE) },
            },
            mainEntityOfPage: absoluteUrl(path),
          },
        ] : undefined}
      />
      <Navbar />

      <main>
      <section className="relative bg-maroon-dark text-primary-foreground py-14 md:py-20">
        <div className="container mx-auto px-4">
          <Link to="/blog" className="inline-flex items-center gap-2 text-sm text-gold hover:underline mb-6">
            <ArrowLeft size={14} /> Back to Blog
          </Link>
          <ScrollReveal>
            <p className="text-gold font-cinzel tracking-[0.2em] text-xs mb-3">
              {post?.category || 'BrajMart'}
            </p>
            <h1 className="font-cinzel text-3xl md:text-5xl font-bold mb-4 text-white">
              {postTitle || 'Blog Post'}
            </h1>
            {post?.excerpt && <p className="max-w-3xl text-base leading-relaxed text-primary-foreground/80">{post.excerpt}</p>}
            <div className="flex flex-wrap items-center gap-4 text-xs text-primary-foreground/70">
              {displayDate && <span className="flex items-center gap-1"><Calendar size={12} /> {displayDate}</span>}
              {readTime > 0 && <span className="flex items-center gap-1"><Clock size={12} /> {readTime} min read</span>}
              {author && <span className="text-gold">By {author}</span>}
            </div>
          </ScrollReveal>
        </div>
      </section>

      <section className="py-14">
        <div className="container mx-auto px-4">
          {loading && (
            <div className="text-center text-muted-foreground">Loading post...</div>
          )}

          {!loading && !post && (
            <div className="text-center text-muted-foreground">This blog post is not available.</div>
          )}

          {post && (
            <article className="max-w-4xl mx-auto">
              <nav aria-label="Breadcrumb" className="mb-8 text-sm text-muted-foreground">
                <ol className="flex flex-wrap items-center gap-2">
                  <li><Link to="/" aria-label="Home" className="hover:text-saffron"><Home size={14} /></Link></li>
                  <li aria-hidden="true">/</li>
                  <li><Link to="/blog" className="hover:text-saffron">Blog</Link></li>
                  <li aria-hidden="true">/</li>
                  <li aria-current="page" className="line-clamp-1">{postTitle}</li>
                </ol>
              </nav>
              {post.coverImage && (
                <div className="aspect-[16/9] rounded-3xl overflow-hidden border border-border shadow-lg mb-10">
                  <img
                    src={post.coverImage}
                    alt={post.coverImageAlt || postTitle}
                    loading="eager"
                    decoding="async"
                    {...({ fetchpriority: 'high' } as Record<string, string>)}
                    width={1280}
                    height={720}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="space-y-6">
                {post.contentFormat === 'markdown'
                  ? renderEditorialMarkdown(post.content || '')
                  : bodyParagraphs.map((para, idx) => {
                    const isHeading = para.length <= 90
                      && !/[.!;,]$/.test(para)
                      && (/^\d+\.\s+/.test(para) || /\?$/.test(para) || /^(?:Final Thoughts|Conclusion|Important Role of Tulsi in Bhakti|Why Devotees Wear Tulsi Mala|Is Tulsi Mala for Chanting and Meditation|Choosing an Authentic Tulsi Mala)$/i.test(para));
                    return isHeading
                      ? <h2 key={idx} className="pt-4 font-cinzel text-2xl font-bold text-maroon">{para}</h2>
                      : <p key={idx} className="text-lg text-foreground/90 leading-relaxed font-playfair">{para}</p>;
                  })}
              </div>
            </article>
          )}
        </div>
      </section>
      </main>

      <Footer />
    </div>
  );
};

export default BlogPostPage;
