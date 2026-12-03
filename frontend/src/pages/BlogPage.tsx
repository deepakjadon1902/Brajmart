import { useEffect, useState } from 'react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { ScrollReveal } from '@/components/ui/ScrollReveal';
import { Calendar, Clock, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { fetchAdminBlogs, fetchBlogs } from '@/lib/api';
import type { BlogPost } from '@/types/blog';
import { useAdminStore } from '@/store/adminStore';
import SEO from '@/components/seo/SEO';
import { breadcrumbSchema } from '@/lib/seo';
import { getInitialData } from '@/lib/initialData';
import { mergeBlogPosts } from '@/lib/blogContent';

const formatDate = (value?: string | null) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const blogRoute = (post: BlogPost) => {
  const slug = String(post.slug || post.title || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
  return slug ? `/blog/${slug}` : '/blog';
};

const BlogPage = () => {
  const initialPosts = mergeBlogPosts(getInitialData()?.blogs || []);
  const [posts, setPosts] = useState<BlogPost[]>(initialPosts);
  const [loading, setLoading] = useState(initialPosts.length === 0);
  const [filter, setFilter] = useState<'all' | 'published' | 'draft'>('published');
  const isAdminAuthenticated = useAdminStore((s) => s.isAdminAuthenticated);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = isAdminAuthenticated ? await fetchAdminBlogs() : await fetchBlogs();
        if (!active) return;
        setPosts(mergeBlogPosts(Array.isArray(data) ? data : []));
      } catch {
        if (!active) return;
        if (isAdminAuthenticated) {
          try {
            const fallback = await fetchBlogs();
            if (!active) return;
            setPosts(mergeBlogPosts(Array.isArray(fallback) ? fallback : []));
            return;
          } catch {
            if (!active) return;
          }
        }
        setPosts((current) => mergeBlogPosts(current));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, [isAdminAuthenticated]);

  useEffect(() => {
    if (isAdminAuthenticated) {
      setFilter('all');
    } else {
      setFilter('published');
    }
  }, [isAdminAuthenticated]);

  const visiblePosts = isAdminAuthenticated
    ? posts.filter((p) => (filter === 'all' ? true : p.status === filter))
    : posts.filter((post) => post.status !== 'draft');

  const featured = visiblePosts[0];
  const rest = visiblePosts.slice(1);

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="BrajMart Blog | Devotional Product Guides & Reading"
        description="Explore practical guides to devotional accessories, Bhagavad Gita editions, and pooja item shopping, alongside other BrajMart blog articles."
        path="/blog"
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Blog', path: '/blog' },
          ]),
        ]}
      />
      <Navbar />

      <main>
      <section className="relative bg-maroon-dark text-primary-foreground py-6 md:py-10">
        <div className="container mx-auto px-4 text-center">
          <ScrollReveal>
            <p className="text-gold font-cinzel tracking-[0.2em] text-sm mb-4">BLOG & GUIDES</p>
            <h1 className="font-cinzel text-3xl md:text-5xl font-bold mb-4 text-white">BrajMart Blog</h1>
            <p className="text-primary-foreground/70 max-w-xl mx-auto font-playfair">
              Browse practical guides to products and reading topics available in the BrajMart catalog.
            </p>
          </ScrollReveal>
        </div>
      </section>

      <section className="py-16 bg-background">
        <div className="container mx-auto px-4 space-y-12">
          {loading && (
            <div className="text-center text-muted-foreground">Loading stories...</div>
          )}

          {!loading && !visiblePosts.length && (
            <div className="text-center text-muted-foreground">No blog posts yet. Check back soon.</div>
          )}

          {isAdminAuthenticated && (
            <div className="flex flex-wrap items-center justify-center gap-3 text-sm">
              {([
                { key: 'all', label: 'All' },
                { key: 'published', label: 'Published' },
                { key: 'draft', label: 'Unpublished' },
              ] as const).map((item) => (
                <button
                  key={item.key}
                  onClick={() => setFilter(item.key)}
                  className={`px-4 py-2 rounded-full border text-xs font-semibold uppercase tracking-wide transition ${
                    filter === item.key
                      ? 'bg-saffron/10 border-saffron text-saffron'
                      : 'border-border text-muted-foreground hover:text-saffron hover:border-saffron/60'
                  }`}
                >
                  {item.label}
                </button>
              ))}
              
            </div>
          )}

          {featured && (
            <ScrollReveal>
              <article className={`grid ${featured.coverImage ? 'md:grid-cols-[1.1fr_1fr]' : ''} gap-8 items-stretch bg-card border border-border rounded-3xl overflow-hidden hover:shadow-xl transition-all`}>
                {featured.coverImage && (
                  <div className="aspect-[3/2] min-h-[240px] md:aspect-auto">
                    <img
                      src={featured.coverImage}
                      alt={featured.coverImageAlt || featured.title}
                      width={960}
                      height={640}
                      loading="eager"
                      decoding="async"
                      {...({ fetchpriority: 'high' } as Record<string, string>)}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <div className="p-8 flex flex-col justify-center">
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className="inline-flex w-fit px-3 py-1 rounded-full bg-saffron/10 text-saffron text-xs font-semibold">
                      {featured.category || 'BrajMart'}
                    </span>
                    {isAdminAuthenticated && featured.status === 'draft' && (
                      <span className="inline-flex w-fit px-3 py-1 rounded-full bg-muted text-brand-muted text-xs font-semibold">
                        Draft
                      </span>
                    )}
                  </div>
                  <h2 className="font-cinzel text-2xl md:text-3xl font-bold text-foreground mb-3">
                    {featured.title}
                  </h2>
                  <p className="text-muted-foreground text-base leading-relaxed font-playfair mb-5">
                    {featured.excerpt}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground mb-5">
                    {(featured.publishedAt || (isAdminAuthenticated && featured.createdAt)) && (
                      <span className="flex items-center gap-1"><Calendar size={12} /> {formatDate(featured.publishedAt || featured.createdAt)}</span>
                    )}
                    {featured.readTime ? <span className="flex items-center gap-1"><Clock size={12} /> {featured.readTime} min read</span> : null}
                    {featured.author ? <span className="text-saffron">By {featured.author}</span> : null}
                  </div>
                  <Link to={blogRoute(featured)} className="inline-flex items-center gap-2 text-saffron font-semibold text-sm hover:underline">
                    Read full story <ArrowRight size={14} />
                  </Link>
                </div>
              </article>
            </ScrollReveal>
          )}

          {!!rest.length && (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {rest.map((post, i) => (
                <ScrollReveal key={post.id} delay={i * 0.08}>
                  <article className="bg-card rounded-2xl border border-border overflow-hidden group hover:border-gold/40 hover:shadow-xl transition-all duration-300">
                    {post.coverImage && (
                      <div className="aspect-[3/2] overflow-hidden">
                        <img
                          src={post.coverImage}
                          alt={post.coverImageAlt || post.title}
                          width={720}
                          height={480}
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                          loading="lazy"
                          decoding="async"
                        />
                      </div>
                    )}
                    <div className="p-6">
                      <div className="flex flex-wrap items-center gap-2 mb-3">
                        <span className="inline-block px-3 py-1 rounded-full bg-saffron/10 text-saffron text-xs font-semibold">
                          {post.category || 'BrajMart'}
                        </span>
                        {isAdminAuthenticated && post.status === 'draft' && (
                          <span className="inline-block px-3 py-1 rounded-full bg-muted text-brand-muted text-xs font-semibold">
                            Draft
                          </span>
                        )}
                      </div>
                      <h3 className="font-playfair text-lg font-bold text-foreground mb-2 line-clamp-2 group-hover:text-saffron transition-colors">
                        {post.title}
                      </h3>
                      <p className="text-muted-foreground text-sm leading-relaxed line-clamp-3 mb-4">{post.excerpt}</p>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <div className="flex items-center gap-3">
                          {(post.publishedAt || (isAdminAuthenticated && post.createdAt)) && <span className="flex items-center gap-1"><Calendar size={12} /> {formatDate(post.publishedAt || post.createdAt)}</span>}
                          {post.readTime ? <span className="flex items-center gap-1"><Clock size={12} /> {post.readTime} min</span> : null}
                        </div>
                        <Link to={blogRoute(post)} className="text-saffron font-semibold flex items-center gap-1 group-hover:gap-2 transition-all">
                          Read <ArrowRight size={12} />
                        </Link>
                      </div>
                    </div>
                  </article>
                </ScrollReveal>
              ))}
            </div>
          )}
        </div>
      </section>
      </main>

      <Footer />
    </div>
  );
};

export default BlogPage;
