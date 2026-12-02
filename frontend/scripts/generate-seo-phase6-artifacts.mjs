import fs from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist');
const docs = path.join(root, 'docs');
const siteUrl = 'https://www.brajmart.com';

const keywords = [
  {
    article: 'How to Choose and Care for a Tulsi Kanthi Mala', slug: 'how-to-choose-and-care-for-a-tulsi-kanthi-mala',
    primary: 'how to choose and care for a Tulsi Kanthi Mala', secondary: 'Tulsi Kanthi Mala care; choosing a Kanthi Mala; what to check before buying a mala',
    intent: 'Informational with commercial investigation; compare catalog details before purchase.', audience: 'Shoppers comparing Kanthi Mala listings and readers seeking item-specific care questions.', role: 'Pillar guide in the initial accessory cluster', cluster: 'Devotional accessories',
    category: '/category/accessories/kanthi-mala', products: '/product/tulsi-kanthi-mala-one-round',
    links: '/category/accessories/kanthi-mala; /category/accessories/japa-mala; /product/tulsi-kanthi-mala-one-round', priority: 'P1 - implemented',
    risk: 'Low to medium: shares Tulsi Mala vocabulary with existing devotional article and commercial Kanthi Mala routes, but focuses on selection and item-specific care.',
    verification: 'Recheck linked product and category routes and current listing details; do not add material, origin, authenticity, or universal care claims without supplier confirmation.',
  },
  {
    article: 'How to Choose a Bhagavad Gita Edition for Your Reading Needs', slug: 'how-to-choose-a-bhagavad-gita-edition',
    primary: 'how to choose a Bhagavad Gita edition', secondary: 'Bhagavad Gita editions by language; comparing Gita book listings; what to check in a book edition',
    intent: 'Informational with commercial investigation; help readers compare edition details.', audience: 'Readers or gift buyers comparing Bhagavad Gita language and edition information.', role: 'Pillar guide in the initial devotional-reading cluster', cluster: 'Devotional reading',
    category: '/category/books/bhagavad-gita', products: '/product/bhagavad-gita-as-it-is-hindi-by-a-c-bhaktivedanta-swami-prabhupada; /product/bhagavad-gita-as-it-is-marathi; /product/introduction-to-bhagavad-gita-book; /product/gita-saar-bhagavad-gita-summary-book',
    links: '/category/books/bhagavad-gita; /category/books; four catalog book pages listed in Related products', priority: 'P1 - implemented',
    risk: 'Low to medium: distinguishes edition-selection intent from transactional Bhagavad Gita category and product pages; avoid targeting exact book titles as the article keyword.',
    verification: 'Confirm linked titles and language labels against the live catalog before each release; do not imply contents, translation quality, or inclusions beyond listing data.',
  },
  {
    article: 'Daily Pooja Essentials: A Practical Shopping Checklist', slug: 'daily-pooja-essentials-checklist',
    primary: 'daily pooja essentials shopping checklist', secondary: 'pooja items checklist; pooja samagri shopping list; choosing pooja vessels and diyas',
    intent: 'Informational/commercial investigation; organize a personal shopping list and browse product types.', audience: 'Household shoppers who already know their own pooja needs and want to browse product types.', role: 'Pillar guide in the initial pooja-essentials cluster', cluster: 'Pooja essentials',
    category: '/category/incense-pooja-items', products: 'No individual product linked; links are to relevant category routes.',
    links: '/category/incense-pooja-items; /category/incense-pooja-items/incense-dhoop; /category/incense-pooja-items/pooja-samagri; /category/incense-pooja-items/pooja-vessels-diya-s', priority: 'P1 - implemented',
    risk: 'Medium: existing pooja-niyam and daily-habit articles cover household practice; this article is deliberately limited to shopping-list organization and catalog navigation.',
    verification: 'Check category names and routes against catalog taxonomy; keep ritual guidance with the reader’s own tradition and product-specific instructions.',
  },
  {
    article: 'ISKCON Vrindavan Prasadam Online Order: Menu & Timings Guide', slug: 'iskcon-vrindavan-prasadam-online-order-menu-price',
    primary: 'ISKCON Vrindavan prasadam online order', secondary: 'ISKCON Vrindavan prasadam menu; prasadam price and timing; online prasadam ordering',
    intent: 'Transactional/order information mixed with local and informational intent, inferred from title and slug.', audience: 'Readers looking for current ISKCON Vrindavan prasadam order information.', role: 'Existing article; review-only pending business verification', cluster: 'Vrindavan prasadam (existing topic; do not expand yet)',
    category: '/category/prasadam/iskcon-prasadam', products: 'No individual product link found in article body.',
    links: 'No contextual category, product, or related-article links found in body.', priority: 'P2 - owner review',
    risk: 'High: query overlaps an ISKCON prasadam category and depends on current menu, price, timing, affiliation, and fulfillment facts.',
    verification: 'Business owner must verify organization relationship, current menu/prices/timings, fulfillment and image relevance; add cited authoritative source and canonical category link only after approval.',
  },
  {
    article: '5 Simple Pooja Niyams to Bring Positive Energy into Your Home', slug: '5-simple-pooja-niyams-to-bring-positive-energy-into-your-home',
    primary: 'pooja practices for home', secondary: 'daily pooja routine; home prayer practices; pooja niyams',
    intent: 'Informational and devotional, inferred from existing title and article body.', audience: 'Readers looking for home pooja practice information; qualified tradition review required.', role: 'Existing supporting article; differentiate and review first', cluster: 'Pooja essentials / household practice',
    category: '/category/incense-pooja-items', products: 'No relevant product link found in article body.',
    links: 'No contextual category, product, or related-article links found in body.', priority: 'P2 - owner review',
    risk: 'Medium to high: overlaps the daily-habits article; title makes an outcome claim about positive energy.',
    verification: 'Review religious instruction and outcome language with a qualified human editor; distinguish from the shopping checklist and cite tradition-specific sources where needed.',
  },
  {
    article: 'Feeling Lost in Life? These Ancient Spiritual Books Have All the Answers', slug: 'feeling-lost-in-life-these-ancient-spiritual-books-have-all-the-answers',
    primary: 'spiritual books for life guidance', secondary: 'devotional books for reading; spiritual reading guide; Bhagavad Gita books',
    intent: 'Informational, inferred from title and existing copy.', audience: 'Readers browsing devotional and spiritual reading; avoid framing as life or health advice.', role: 'Existing supporting article; revise its absolute title and verify references first', cluster: 'Devotional reading',
    category: '/category/books', products: 'No individual product link found in article body.',
    links: 'No contextual category, product, or related-article links found in body.', priority: 'P2 - owner review',
    risk: 'Medium: broad books topic touches the books category; title’s “all the answers” is absolute and should not be used as a product promise.',
    verification: 'Review the title and any religious or emotional-wellbeing claims; map each named book to a live catalog page only when content is accurate.',
  },
  {
    article: '7 Real Benefits of Eating Sattvic Food for a Healthy Mind and Body', slug: '7-real-benefits-of-eating-sattvic-food-for-a-healthy-mind-and-body',
    primary: 'sattvic food and wellbeing', secondary: 'sattvic food beliefs; sattvic diet benefits; sattvic eating',
    intent: 'Informational, inferred from title and article body.', audience: 'Readers interested in sattvic food beliefs; health claims require qualified review.', role: 'Existing article; defer expansion pending evidence review', cluster: 'Food and devotional practice (verification required)',
    category: 'No directly equivalent food category identified in the Phase 5 category map.', products: 'No related product link approved; do not treat prasadam listings as equivalent without owner confirmation.',
    links: 'No contextual category, product, or related-article links found in body.', priority: 'P3 - defer pending evidence review',
    risk: 'Low product overlap but high factual/health-claim risk; do not expand this topic without reliable sources and review.',
    verification: 'Nutrition/health statements require reliable evidence and qualified review; clearly attribute religious beliefs and do not present them as medical facts.',
  },
  {
    article: 'Daily Habits That Can Bring Peace and Positivity in Life', slug: 'daily-habits-that-can-bring-peace-and-positivity-in-life',
    primary: 'spiritual daily habits for peace', secondary: 'daily devotional habits; gratitude and prayer practices; spiritual reading routine',
    intent: 'Informational and devotional, inferred from existing title and article body.', audience: 'Readers exploring devotional routines and reflective practices; wellbeing claims require review.', role: 'Existing supporting article; resolve topic overlap and review claims first', cluster: 'Pooja essentials / household practice',
    category: '/category/accessories/kanthi-mala; /category/books (only after relevance review)', products: 'No individual product link found in article body.',
    links: 'No contextual category, product, or related-article links found in body.', priority: 'P2 - owner review',
    risk: 'High: overlaps the pooja-niyam article and Tulsi Mala article; contains wellbeing and product-effect claims.',
    verification: 'Distinguish from adjacent articles; review claims about stress, calmness, purity, and effects of products; add only directly useful canonical links.',
  },
  {
    article: 'How Tulsi Mala Strengthens Your Bond with Lord Krishna', slug: 'how-tulsi-mala-strengthens-your-bond-with-lord-krishna',
    primary: 'Tulsi mala significance in Krishna bhakti', secondary: 'Tulsi mala devotional use; Kanthi Mala and Japa Mala; beliefs about Tulsi beads',
    intent: 'Informational/devotional, inferred from title and existing copy.', audience: 'Readers seeking tradition-specific context about Tulsi Mala and Krishna bhakti.', role: 'Existing supporting article; review belief claims before linking', cluster: 'Devotional accessories',
    category: '/category/accessories/kanthi-mala; /category/accessories/japa-mala', products: 'No individual product link found in article body.',
    links: 'No contextual category, product, or related-article links found in body.', priority: 'P2 - owner review',
    risk: 'Medium: shares Tulsi Mala language with the new practical care guide and commercial accessory routes; keep the devotional belief intent distinct.',
    verification: 'Attribute beliefs accurately to relevant traditions and review claims about authenticity, purity, energy, concentration, and spiritual effects before linking to merchandise.',
  },
];

const recommendations = {
  'iskcon-vrindavan-prasadam-online-order-menu-price': 'Owner verification required for temple/organization association, current menu, prices, timings, and fulfillment. Rewrite the keyword-list excerpt; add a relevant category link and check image/alt text after visual review.',
  '5-simple-pooja-niyams-to-bring-positive-energy-into-your-home': 'Human review of practice and outcome claims; distinguish from the daily-habits article; add authoritative references and a relevant category link only where useful.',
  'feeling-lost-in-life-these-ancient-spiritual-books-have-all-the-answers': 'Revise the absolute “all the answers” promise, verify book references, and add links to the Books category and products only when each named item is accurate.',
  '7-real-benefits-of-eating-sattvic-food-for-a-healthy-mind-and-body': 'Pause expansion pending evidence and qualified review of health/nutrition claims; do not map the topic to prasadam merchandise without owner confirmation.',
  'daily-habits-that-can-bring-peace-and-positivity-in-life': 'Differentiate from the pooja-niyam article; review stress, calmness, purity, and product-effect statements; add only genuinely useful links after review.',
  'how-tulsi-mala-strengthens-your-bond-with-lord-krishna': 'Review and attribute devotional claims; remove or substantiate authenticity, purity, energy, and effect language; distinguish devotional education from shopping intent.',
};

const csvCell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
const writeCsv = async (filename, rows, headers) => {
  const text = [headers, ...rows.map((row) => headers.map((header) => row[header] ?? ''))]
    .map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
  await fs.writeFile(path.join(docs, filename), `\uFEFF${text}`, 'utf8');
};
const normalizeText = (value) => String(value || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16))).replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code))).replace(/\s+/g, ' ').trim();
const stripTags = (value) => normalizeText(String(value || '').replace(/<script\b[\s\S]*?<\/script>/gi, ' ').replace(/<style\b[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' '));
const capture = (html, regex) => normalizeText(html.match(regex)?.[1] || '');
const tagCount = (html, regex) => [...html.matchAll(regex)].length;
const toSlug = (value) => String(value || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
const getAttribute = (tag, name) => normalizeText(tag.match(new RegExp(`\\b${name}=["']([^"']*)["']`, 'i'))?.[1] || '');
const findTagWithAttribute = (html, tagName, name, value) => [...html.matchAll(new RegExp(`<${tagName}\\b[^>]*>`, 'gi'))]
  .map((match) => match[0]).find((tag) => getAttribute(tag, name).toLowerCase() === value.toLowerCase()) || '';

const sitemap = await fs.readFile(path.join(root, 'public/sitemap-blog.xml'), 'utf8');
const blogPaths = [...sitemap.matchAll(/<loc>(https?:\/\/[^<]+)<\/loc>/gi)].map((match) => new URL(match[1]).pathname.replace(/\/$/, '') || '/');
const uniqueBlogPaths = new Set(blogPaths);
if (uniqueBlogPaths.size !== blogPaths.length) throw new Error('The blog sitemap contains duplicate URLs.');

const htmlFiles = [];
const walk = async (directory) => {
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const resolved = path.join(directory, entry.name);
    if (entry.isDirectory()) await walk(resolved);
    else if (entry.isFile() && entry.name === 'index.html') htmlFiles.push(resolved);
  }
};
await walk(dist);
const routePaths = new Set(htmlFiles.map((file) => {
  const relative = path.relative(dist, path.dirname(file)).split(path.sep).join('/');
  return relative ? `/${relative}` : '/';
}));

const articlePaths = blogPaths.filter((route) => route.startsWith('/blog/') && route !== '/blog');
const marker = 'window.__BRAJMART_INITIAL_DATA__=';
const inventory = [];
const validationErrors = [];
for (const route of articlePaths) {
  const file = path.join(dist, route.slice(1), 'index.html');
  const html = await fs.readFile(file, 'utf8');
  const title = capture(html, /<title[^>]*>([\s\S]*?)<\/title>/i);
  const description = getAttribute(findTagWithAttribute(html, 'meta', 'name', 'description'), 'content');
  const canonical = getAttribute(findTagWithAttribute(html, 'link', 'rel', 'canonical'), 'href');
  const robots = getAttribute(findTagWithAttribute(html, 'meta', 'name', 'robots'), 'content');
  const h1 = stripTags(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || '');
  const h1Count = tagCount(html, /<h1\b/gi);
  const articleHtml = html.match(/<article\b[\s\S]*?<\/article>/i)?.[0] || '';
  const articleText = stripTags(articleHtml);
  const scripts = [...html.matchAll(/<script\b(?=[^>]*type=["']application\/ld\+json["'])[^>]*>([\s\S]*?)<\/script>/gi)];
  const schemas = scripts.flatMap((match) => {
    try { return [JSON.parse(match[1])]; } catch { return []; }
  });
  const schemaTypes = schemas.flatMap((schema) => Array.isArray(schema['@graph']) ? schema['@graph'].map((item) => item['@type']) : [schema['@type']]).flat().filter(Boolean);
  const articleSchema = schemas.flatMap((schema) => Array.isArray(schema['@graph']) ? schema['@graph'] : [schema]).find((schema) => ['BlogPosting', 'Article'].includes(schema?.['@type']));
  const slug = route.split('/').at(-1);
  const start = html.indexOf(marker);
  const end = html.indexOf('</script>', start);
  let initialData = {};
  if (start >= 0 && end > start) {
    try { initialData = JSON.parse(html.slice(start + marker.length, end).trim().replace(/;\s*$/, '')); } catch { /* validation below reports missing source data */ }
  }
  const post = (initialData.blogs || []).find((item) => toSlug(item.slug || item.title) === slug);
  const content = String(post?.content || '');
  const wordCount = content.trim().split(/\s+/).filter(Boolean).length;
  const visibleWordCount = articleText.split(/\s+/).filter(Boolean).length;
  const imageTags = [...articleHtml.matchAll(/<img\b[^>]*>/gi)].map((match) => match[0]);
  const imagesMissingDimensions = imageTags.filter((tag) => !getAttribute(tag, 'width') || !getAttribute(tag, 'height'));
  const hasBreadcrumb = schemaTypes.some((type) => type === 'BreadcrumbList');
  const hasArticleSchema = Boolean(articleSchema);
  const expectedCanonical = `${siteUrl}${route}`;
  const expectedTitleCount = tagCount(html, /<title\b/gi);
  const descriptionCount = tagCount(html, /<meta\s+[^>]*name=["']description["']/gi);
  const canonicalCount = tagCount(html, /<link\s+[^>]*rel=["']canonical["']/gi);
  const robotCount = tagCount(html, /<meta\s+[^>]*name=["']robots["']/gi);
  const contextualLinks = [...articleHtml.matchAll(/\bhref=["']([^"']+)["']/gi)]
    .map((match) => normalizeText(match[1]))
    .filter((href) => href.startsWith('/category/') || href.startsWith('/product/') || href.startsWith('/blog/'));
  const brokenLinks = contextualLinks.filter((href) => !routePaths.has(href.split(/[?#]/)[0].replace(/\/$/, '') || '/'));
  const linkStatus = contextualLinks.length
    ? `${contextualLinks.length} contextual link(s); ${brokenLinks.length ? `broken: ${brokenLinks.join('; ')}` : 'all category/product/article destinations exist in prerender output'}`
    : 'No contextual category, product, or article links in body; breadcrumb only.';
  const matchingKeyword = keywords.find((item) => item.slug === slug);
  const isNew = Boolean(post?.id && String(post.id).startsWith('editorial-'));
  const imageStatus = imageTags.length
    ? `${imageTags.length} visible image(s); alt: ${imageTags.map((tag) => capture(tag, /\balt=["']([^"']*)["']/i) || '(empty)').join('; ')}. Remote visual accuracy not verified.`
    : 'No featured image; no image alt required.';
  const contentStatus = `${isNew ? 'New local editorial article' : 'Existing CMS article'}; ${wordCount} source words; ${visibleWordCount} visible article words; ${content.trim() ? 'body rendered in prerendered HTML' : 'BODY MISSING'}. ${imageStatus}`;
  const schemaStatus = `${hasArticleSchema ? `${articleSchema['@type']} present` : 'Article/BlogPosting missing'}; ${hasBreadcrumb ? 'BreadcrumbList present' : 'BreadcrumbList missing'}; headline=${articleSchema?.headline === h1 ? 'matches H1' : 'MISMATCH'}; author=${articleSchema?.author?.name || 'not asserted'}; dates=${articleSchema?.datePublished || 'no datePublished'} / ${articleSchema?.dateModified || 'no dateModified'}.`;

  if (!post) validationErrors.push(`${route}: initial blog data missing`);
  if (!h1 || !title || !description) validationErrors.push(`${route}: missing title, description, or H1`);
  if (h1Count !== 1) validationErrors.push(`${route}: expected one H1, found ${h1Count}`);
  if (expectedTitleCount !== 1 || descriptionCount !== 1 || canonicalCount !== 1 || robotCount !== 1) validationErrors.push(`${route}: duplicate or missing title/description/canonical/robots tags (${expectedTitleCount}/${descriptionCount}/${canonicalCount}/${robotCount})`);
  if (canonical !== expectedCanonical) validationErrors.push(`${route}: canonical mismatch (${canonical} != ${expectedCanonical})`);
  if (!/^index\s*,\s*follow$/i.test(robots)) validationErrors.push(`${route}: unexpected robots directive (${robots})`);
  if (!hasArticleSchema || !hasBreadcrumb || articleSchema?.headline !== h1) validationErrors.push(`${route}: article/Breadcrumb schema missing or headline differs from visible H1`);
  if (!content.trim() || visibleWordCount < 100 || /This post will be updated soon/i.test(articleHtml)) validationErrors.push(`${route}: article body is empty, thin in HTML, or contains a placeholder`);
  if (brokenLinks.length) validationErrors.push(`${route}: broken contextual links ${brokenLinks.join(', ')}`);
  if (imagesMissingDimensions.length) validationErrors.push(`${route}: article image missing explicit width/height`);
  if (imageTags.some((tag) => !getAttribute(tag, 'alt'))) validationErrors.push(`${route}: article image has no alt text`);
  if (post?.status !== 'published') validationErrors.push(`${route}: non-published content is in the article sitemap`);
  if (post?.author && articleSchema?.author?.name !== post.author) validationErrors.push(`${route}: schema author differs from source article author`);
  if (!post?.author && articleSchema?.author) validationErrors.push(`${route}: schema asserts an author absent from the source article`);
  if (post?.publishedAt && articleSchema?.datePublished !== post.publishedAt) validationErrors.push(`${route}: datePublished differs from stored publication date`);
  if (!post?.publishedAt && articleSchema?.datePublished) validationErrors.push(`${route}: datePublished is asserted without a stored publication date`);
  if (post?.updatedAt && articleSchema?.dateModified !== post.updatedAt) validationErrors.push(`${route}: dateModified differs from stored update date`);
  if (!post?.updatedAt && articleSchema?.dateModified) validationErrors.push(`${route}: dateModified is asserted without a stored update date`);
  if (articleSchema?.description !== description) validationErrors.push(`${route}: Article description differs from meta description`);
  for (const [tag, attribute, value, label] of [
    ['meta', 'property', 'og:title', 'Open Graph title'], ['meta', 'property', 'og:description', 'Open Graph description'],
    ['meta', 'property', 'og:image', 'Open Graph image'], ['meta', 'name', 'twitter:title', 'Twitter title'],
    ['meta', 'name', 'twitter:description', 'Twitter description'], ['meta', 'name', 'twitter:image', 'Twitter image'],
  ]) {
    const matchingTag = findTagWithAttribute(html, tag, attribute, value);
    if (!matchingTag || !getAttribute(matchingTag, 'content')) validationErrors.push(`${route}: ${label} missing`);
  }
  if (post?.coverImage) {
    const expectedImage = new URL(post.coverImage, siteUrl).href;
    const schemaImage = Array.isArray(articleSchema?.image) ? articleSchema.image[0] : articleSchema?.image?.url || articleSchema?.image;
    if (schemaImage !== expectedImage) validationErrors.push(`${route}: Article image schema differs from visible article cover`);
  } else if (articleSchema?.image) {
    validationErrors.push(`${route}: Article schema asserts an image without a visible article cover`);
  }

  const fallbackRecommendation = isNew
    ? 'Review the local editorial copy, product/category availability, and editorial sign-off before the next production deployment.'
    : 'Human review the claims and image; add a relevant contextual link where useful. Existing CMS content was audited but not modified.';
  inventory.push({
    'Article type': isNew ? 'New local editorial article' : 'Existing published CMS article',
    URL: `${siteUrl}${route}`,
    Title: title,
    H1: h1,
    Canonical: canonical,
    Indexability: robots,
    'Content status': contentStatus,
    'Internal-link status': linkStatus,
    'Schema status': schemaStatus,
    'Recommended action': recommendations[slug] || fallbackRecommendation,
  });
  if (!matchingKeyword) validationErrors.push(`${route}: no content keyword map entry`);
}

const blogIndexFile = path.join(dist, 'blog', 'index.html');
const blogIndexHtml = await fs.readFile(blogIndexFile, 'utf8');
const blogIndexTitle = capture(blogIndexHtml, /<title[^>]*>([\s\S]*?)<\/title>/i);
const blogIndexH1 = capture(blogIndexHtml, /<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
const blogIndexCanonical = getAttribute(findTagWithAttribute(blogIndexHtml, 'link', 'rel', 'canonical'), 'href');
const sitemapPages = await fs.readFile(path.join(root, 'public/sitemap-pages.xml'), 'utf8');
const sitemapIndex = await fs.readFile(path.join(root, 'public/sitemap-index.xml'), 'utf8');
if (!sitemapPages.includes(`<loc>${siteUrl}/blog</loc>`)) validationErrors.push('The blog index is missing from sitemap-pages.xml');
if (!sitemapIndex.includes(`${siteUrl}/sitemap-blog.xml`) || !sitemapIndex.includes(`${siteUrl}/sitemap-pages.xml`)) validationErrors.push('The sitemap index is missing the blog or static-page sitemap.');
const indexArticleLinks = [...blogIndexHtml.matchAll(/\bhref=["'](\/blog\/[^"'#?]+)["']/gi)].map((match) => match[1].replace(/\/$/, ''));
const indexMissingLinks = articlePaths.filter((route) => !indexArticleLinks.includes(route));
if (indexMissingLinks.length) validationErrors.push(`Blog index is missing links to ${indexMissingLinks.join(', ')}`);
if (blogIndexCanonical !== `${siteUrl}/blog`) validationErrors.push(`Blog index canonical mismatch (${blogIndexCanonical})`);
if (tagCount(blogIndexHtml, /<title\b/gi) !== 1 || tagCount(blogIndexHtml, /<meta\s+[^>]*name=["']description["']/gi) !== 1) validationErrors.push('Blog index has duplicate or missing title/description tags');
if (!blogIndexH1) validationErrors.push('Blog index H1 is missing');
if (tagCount(blogIndexHtml, /<h1\b/gi) !== 1) validationErrors.push('Blog index should contain exactly one H1');

for (const [categoryPath, articlePath] of [
  ['/category/accessories/kanthi-mala', '/blog/how-to-choose-and-care-for-a-tulsi-kanthi-mala'],
  ['/category/books/bhagavad-gita', '/blog/how-to-choose-a-bhagavad-gita-edition'],
  ['/category/incense-pooja-items', '/blog/daily-pooja-essentials-checklist'],
]) {
  const categoryHtml = await fs.readFile(path.join(dist, categoryPath.slice(1), 'index.html'), 'utf8');
  if (!new RegExp(`href=["']${articlePath.replaceAll('/', '\\/')}["']`).test(categoryHtml)) {
    validationErrors.push(`${categoryPath}: contextual link to ${articlePath} missing`);
  }
}

const titles = inventory.map((row) => row.Title.toLowerCase());
const descriptions = [];
for (const route of articlePaths) {
  const html = await fs.readFile(path.join(dist, route.slice(1), 'index.html'), 'utf8');
  descriptions.push(getAttribute(findTagWithAttribute(html, 'meta', 'name', 'description'), 'content').toLowerCase());
}
if (new Set(titles).size !== titles.length) validationErrors.push('Article SEO titles are not unique.');
if (new Set(descriptions).size !== descriptions.length) validationErrors.push('Article meta descriptions are not unique.');
const h1s = inventory.map((row) => row.H1.toLowerCase());
if (new Set(h1s).size !== h1s.length) validationErrors.push('Article H1 headings are not unique.');

const sitemapEntries = [...sitemap.matchAll(/<url>\s*<loc>(https?:\/\/[^<]+)<\/loc>([\s\S]*?)<\/url>/gi)].map((match) => ({
  route: new URL(match[1]).pathname.replace(/\/$/, '') || '/',
  lastmod: capture(match[2], /<lastmod>([^<]+)<\/lastmod>/i),
}));
for (const entry of sitemapEntries) {
  const slug = entry.route.split('/').at(-1);
  const pageFile = path.join(dist, entry.route.slice(1), 'index.html');
  const pageHtml = await fs.readFile(pageFile, 'utf8');
  const markerIndex = pageHtml.indexOf(marker);
  const markerEnd = pageHtml.indexOf('</script>', markerIndex);
  const pageData = markerIndex >= 0 && markerEnd > markerIndex
    ? JSON.parse(pageHtml.slice(markerIndex + marker.length, markerEnd).trim().replace(/;\s*$/, ''))
    : {};
  const pagePost = (pageData.blogs || []).find((item) => toSlug(item.slug || item.title) === slug);
  const expectedLastmod = pagePost?.updatedAt || pagePost?.publishedAt || pagePost?.createdAt || '';
  if (entry.lastmod !== expectedLastmod) validationErrors.push(`${entry.route}: sitemap lastmod does not match source content data (expected ${expectedLastmod || 'omitted'})`);
}

await writeCsv('seo-content-inventory.csv', inventory, [
  'Article type', 'URL', 'Title', 'H1', 'Canonical', 'Indexability', 'Content status', 'Internal-link status', 'Schema status', 'Recommended action',
]);
await writeCsv('seo-content-keyword-map.csv', keywords.map((item) => ({
  'Article/topic': item.article, 'URL slug': item.slug, 'Primary keyword': item.primary, 'Secondary keywords': item.secondary,
  'Search intent': item.intent, 'Target audience': item.audience, 'Topic cluster': item.cluster, 'Cluster role': item.role, 'Related category': item.category,
  'Related products': item.products, 'Recommended internal links': item.links, 'Priority': item.priority,
  'Cannibalization risk': item.risk, 'Research and verification requirements': item.verification,
})), [
  'Article/topic', 'URL slug', 'Primary keyword', 'Secondary keywords', 'Search intent', 'Target audience', 'Topic cluster', 'Cluster role',
  'Related category', 'Related products', 'Recommended internal links', 'Priority', 'Cannibalization risk', 'Research and verification requirements',
]);

console.log(JSON.stringify({
  articleRoutes: articlePaths.length,
  auditedArticleRows: inventory.length,
  newLocalArticles: inventory.filter((row) => row['Article type'].startsWith('New')).length,
  existingCmsArticles: inventory.filter((row) => row['Article type'].startsWith('Existing')).length,
  keywordTopicsMapped: keywords.length,
  blogIndex: { title: blogIndexTitle, h1: blogIndexH1, canonical: blogIndexCanonical, linkedArticles: new Set(indexArticleLinks).size },
  validationErrors,
}, null, 2));
if (validationErrors.length) process.exitCode = 1;
