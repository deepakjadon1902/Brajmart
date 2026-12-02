import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { BlogPost } from '@/types/blog';
import editorialArticles from '@/data/editorialArticles.json';

export const EDITORIAL_ARTICLES = editorialArticles as BlogPost[];

const normalizedSlug = (value: string) => String(value || '')
  .toLowerCase()
  .trim()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/(^-|-$)+/g, '');

export const mergeBlogPosts = (posts: BlogPost[]) => {
  const localArticles = EDITORIAL_ARTICLES.filter((post) => post.status === 'published');
  return [...localArticles, ...posts.filter((post) => !localArticles.some((article) => normalizedSlug(article.slug) === normalizedSlug(post.slug || post.title)))];
};

const renderInline = (text: string, keyPrefix: string): ReactNode[] => {
  const output: ReactNode[] = [];
  const pattern = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*/g;
  let cursor = 0;
  let match: RegExpExecArray | null;
  let index = 0;
  while ((match = pattern.exec(text))) {
    if (match.index > cursor) output.push(text.slice(cursor, match.index));
    if (match[1] && match[2]?.startsWith('/') && !match[2].startsWith('//')) {
      output.push(<Link key={`${keyPrefix}-${index}`} to={match[2]} className="font-semibold text-saffron underline decoration-saffron/40 underline-offset-2 hover:decoration-saffron">{match[1]}</Link>);
    } else if (match[3]) {
      output.push(<strong key={`${keyPrefix}-${index}`}>{match[3]}</strong>);
    } else {
      output.push(match[0]);
    }
    cursor = pattern.lastIndex;
    index += 1;
  }
  if (cursor < text.length) output.push(text.slice(cursor));
  return output;
};

export const renderEditorialMarkdown = (content: string) => {
  const blocks = String(content || '').trim().split(/\n\s*\n/).filter(Boolean);
  return blocks.map((block, index) => {
    const trimmed = block.trim();
    const heading = trimmed.match(/^(#{2,3})\s+(.+)$/);
    if (heading?.[1].length === 2) {
      return <h2 key={`h2-${index}`} className="pt-4 font-cinzel text-2xl font-bold text-maroon">{renderInline(heading[2], `h2-${index}`)}</h2>;
    }
    if (heading?.[1].length === 3) {
      return <h3 key={`h3-${index}`} className="pt-2 font-playfair text-xl font-bold text-foreground">{renderInline(heading[2], `h3-${index}`)}</h3>;
    }
    const lines = trimmed.split(/\r?\n/);
    if (lines.every((line) => /^\s*[-*]\s+/.test(line))) {
      return (
        <ul key={`list-${index}`} className="list-disc space-y-2 pl-6 text-lg leading-relaxed text-foreground/90">
          {lines.map((line, itemIndex) => <li key={`list-${index}-${itemIndex}`}>{renderInline(line.replace(/^\s*[-*]\s+/, ''), `list-${index}-${itemIndex}`)}</li>)}
        </ul>
      );
    }
    return <p key={`p-${index}`} className="text-lg leading-relaxed text-foreground/90">{renderInline(lines.join(' '), `p-${index}`)}</p>;
  });
};
