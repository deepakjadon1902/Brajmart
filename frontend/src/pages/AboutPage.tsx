import { BookOpen, Heart, MapPin, Package, ShoppingBag, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { ScrollReveal } from '@/components/ui/ScrollReveal';
import SEO from '@/components/seo/SEO';
import { SITE_URL, breadcrumbSchema } from '@/lib/seo';

const offerings = [
  { icon: Package, label: 'Prasadam and devotional foods', href: '/category/prasadam' },
  { icon: Heart, label: 'Tulsi malas and devotional accessories', href: '/category/accessories' },
  { icon: BookOpen, label: 'Spiritual books and devotional reading', href: '/category/books' },
  { icon: ShoppingBag, label: 'Deity idols, shringar and puja items', href: '/category/idols-shringar' },
  { icon: Truck, label: 'Clothing, groceries and everyday products', href: '/categories' },
];

const AboutPage = () => (
  <div className="min-h-screen bg-background">
    <SEO
      title="About BrajMart | Devotional Products from Vrindavan"
      description="Learn about BrajMart EcomTech LLP, an online store based in Vrindavan, Mathura, Uttar Pradesh, with devotional products, books, puja items and everyday essentials."
      path="/about"
      schema={[
        breadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'About BrajMart', path: '/about' },
        ]),
        {
          '@context': 'https://schema.org',
          '@type': 'AboutPage',
          name: 'About BrajMart',
          url: `${SITE_URL}/about`,
        },
      ]}
    />
    <Navbar />

    <section className="relative overflow-hidden bg-maroon-dark py-8 text-primary-foreground md:py-12">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,hsl(var(--gold)/0.08),transparent_60%)]" />
      <div className="container relative z-10 mx-auto px-4 text-center">
        <ScrollReveal>
          <p className="mb-4 font-cinzel text-sm tracking-[0.2em] text-gold">ABOUT BRAJMART</p>
          <h1 className="mb-5 font-cinzel text-3xl font-bold leading-tight text-white md:text-5xl">
            Devotional products and everyday essentials
          </h1>
          <p className="mx-auto max-w-3xl text-base leading-relaxed text-primary-foreground/75 md:text-lg">
            BrajMart is an online store operated by BrajMart EcomTech LLP, based in Vrindavan, Mathura, Uttar Pradesh. Browse products for puja, reading, home mandir use, gifting and daily life.
          </p>
        </ScrollReveal>
      </div>
    </section>

    <main>
      <section className="bg-background py-12 md:py-16">
        <div className="container mx-auto px-4">
          <ScrollReveal>
            <div className="mx-auto mb-8 max-w-3xl text-center">
              <p className="mb-3 font-cinzel text-xs tracking-widest text-gold">WHAT YOU CAN FIND</p>
              <h2 className="font-cinzel text-2xl font-bold text-foreground md:text-3xl">Browse the BrajMart catalog</h2>
              <p className="mt-3 leading-relaxed text-muted-foreground">
                The store brings together devotional and daily-use product categories. Open a category or product page to review the details listed for each item.
              </p>
            </div>
          </ScrollReveal>
          <div className="mx-auto grid max-w-5xl gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {offerings.map((item) => (
              <ScrollReveal key={item.label}>
                <Link to={item.href} className="flex h-full items-start gap-3 rounded-xl border border-border bg-card px-4 py-4 transition hover:border-gold/50 hover:shadow-md">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-saffron/10">
                    <item.icon size={19} className="text-saffron" aria-hidden="true" />
                  </span>
                  <span className="pt-2 text-sm font-semibold text-foreground">{item.label}</span>
                </Link>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-pearl py-12 md:py-16">
        <div className="container mx-auto px-4">
          <ScrollReveal>
            <div className="mx-auto mb-8 max-w-3xl text-center">
              <p className="mb-3 font-cinzel text-xs tracking-widest text-gold">SHOPPING INFORMATION</p>
              <h2 className="font-cinzel text-2xl font-bold text-foreground md:text-3xl">Details before you order</h2>
            </div>
          </ScrollReveal>
          <div className="mx-auto grid max-w-5xl gap-4 md:grid-cols-3">
            {[
              { icon: Package, title: 'Product pages', text: 'Review the listed description, photos, current price, stock and any available options for an item.' },
              { icon: Truck, title: 'Delivery details', text: 'Enter your delivery PIN code at checkout to check serviceability and review current shipping charges.' },
              { icon: ShoppingBag, title: 'Order support', text: 'Use the order tracking page or contact BrajMart if you need help with an order.' },
            ].map((item) => (
              <ScrollReveal key={item.title}>
                <div className="h-full rounded-xl border border-border bg-card p-5">
                  <item.icon size={22} className="text-saffron" aria-hidden="true" />
                  <h3 className="mt-4 font-cinzel font-bold text-foreground">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-background py-12 md:py-16">
        <div className="container mx-auto px-4">
          <div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-2">
            <ScrollReveal>
              <div className="h-full rounded-2xl border border-border bg-card p-6 md:p-8">
                <p className="mb-3 font-cinzel text-xs tracking-widest text-gold">BUSINESS DETAILS</p>
                <h2 className="font-cinzel text-2xl font-bold text-foreground">BrajMart EcomTech LLP</h2>
                <p className="mt-4 flex gap-2 text-sm leading-relaxed text-muted-foreground">
                  <MapPin size={18} className="mt-0.5 shrink-0 text-saffron" aria-hidden="true" />
                  Keshav Kunj, Near ISKCON Raman Reti, Vrindavan, Mathura, Uttar Pradesh 281121, India
                </p>
                <a className="mt-4 block text-sm font-semibold text-maroon hover:underline" href="mailto:support@brajmart.com">support@brajmart.com</a>
                <a className="mt-2 block text-sm font-semibold text-maroon hover:underline" href="tel:+919634359003">+91 9634359003</a>
              </div>
            </ScrollReveal>
            <ScrollReveal>
              <div className="h-full rounded-2xl border border-border bg-pearl p-6 md:p-8">
                <p className="mb-3 font-cinzel text-xs tracking-widest text-gold">NEED HELP?</p>
                <h2 className="font-cinzel text-2xl font-bold text-foreground">Contact BrajMart</h2>
                <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                  For a product question, delivery check or order concern, use the listed support channels. Review the shipping and return policies before placing an order.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link to="/contact" className="rounded-lg bg-maroon px-4 py-2.5 text-sm font-bold text-white hover:bg-saffron">Contact Us</Link>
                  <Link to="/shipping-delivery" className="rounded-lg border border-border bg-card px-4 py-2.5 text-sm font-bold text-foreground hover:border-gold/50">Shipping & Delivery</Link>
                  <Link to="/return-policy" className="rounded-lg border border-border bg-card px-4 py-2.5 text-sm font-bold text-foreground hover:border-gold/50">Return Policy</Link>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>
    </main>

    <Footer />
  </div>
);

export default AboutPage;
