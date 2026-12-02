import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { ScrollReveal } from '@/components/ui/ScrollReveal';
import { Search, ShoppingCart, Truck, RotateCcw, CreditCard, User, HelpCircle, ChevronRight } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Link } from 'react-router-dom';
import { useState } from 'react';
import SEO from '@/components/seo/SEO';
import { breadcrumbSchema } from '@/lib/seo';

const topics = [
  { icon: ShoppingCart, title: 'Orders & Purchases', desc: 'Place, modify, or cancel orders', link: '/track-order' },
  { icon: Truck, title: 'Shipping & Delivery', desc: 'Track shipments and delivery info', link: '/shipping-delivery' },
  { icon: RotateCcw, title: 'Returns & Refunds', desc: 'Return policy and refund process', link: '/return-policy' },
  { icon: CreditCard, title: 'Payments', desc: 'Payment methods and billing', link: '/payment-method' },
  { icon: User, title: 'My Account', desc: 'Profile, addresses, and settings', link: '/profile' },
  { icon: HelpCircle, title: 'General Queries', desc: 'FAQs and common questions', link: '/contact' },
];

const faqs = [
  { q: 'How do I track my order?', a: 'Use the Track Order page or the orders section of your profile and enter the information requested. The status shown depends on the updates available for your order.' },
  { q: 'What payment methods do you accept?', a: 'Choose from the online payment options shown at checkout. Cash on delivery appears only when the items in your order and delivery PIN code are eligible.' },
  { q: 'How long does delivery take?', a: 'The product page shows the current configured delivery estimate after dispatch. Enter your delivery PIN code at checkout to check serviceability and review the current shipping charge.' },
  { q: 'Can I return a product?', a: 'Return eligibility depends on the product and its condition. Read the Return Policy for the current rules, or contact customer support with your order details.' },
  { q: 'Are your products authentic?', a: 'Check the product description and any sourcing information shown on its individual page. Contact BrajMart support if you need details that are not listed.' },
  { q: 'Do you ship internationally?', a: 'BrajMart currently lists delivery within India. Contact support before ordering if you need to ask about delivery outside India.' },
  { q: 'How do I apply a coupon code?', a: 'Enter the coupon code in the cart or checkout and review whether the discount applies to your order before placing it.' },
  { q: 'What if I receive a damaged product?', a: 'Contact support within 48 hours of delivery with your order details and photos of the item. Review the Return Policy for the current eligibility rules and next steps.' },
];

const HelpCenterPage = () => {
  const [search, setSearch] = useState('');
  const filtered = faqs.filter(f => f.q.toLowerCase().includes(search.toLowerCase()) || f.a.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Help Center | BrajMart Support & FAQs"
        description="Find answers about orders, shipping, returns, payments and account support at BrajMart. Search FAQs or browse help topics."
        path="/help-center"
        schema={breadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Help Center', path: '/help-center' },
        ])}
      />
      <Navbar />

      <section className="relative bg-maroon-dark text-primary-foreground py-6 md:py-10">
        <div className="container mx-auto px-4 text-center">
          <ScrollReveal>
            <p className="text-gold font-cinzel tracking-[0.2em] text-sm mb-4">WE'RE HERE TO HELP</p>
            <h1 className="font-cinzel text-3xl md:text-5xl font-bold mb-6 text-white">Help Center</h1>
            <div className="max-w-lg mx-auto flex rounded-full border border-primary-foreground/20 overflow-hidden bg-primary-foreground/5">
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search for help..." className="flex-1 px-5 py-3 bg-transparent text-sm outline-none placeholder:text-primary-foreground/40" />
              <button className="px-5 text-gold"><Search size={18} /></button>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* Topics */}
      <section className="py-16 bg-background">
        <div className="container mx-auto px-4">
          <ScrollReveal>
            <h2 className="font-cinzel text-2xl font-bold text-foreground text-center mb-10">Browse by Topic</h2>
          </ScrollReveal>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 max-w-4xl mx-auto mb-16">
            {topics.map((t, i) => (
              <ScrollReveal key={t.title} delay={i * 0.06}>
                <Link to={t.link} className="flex items-center gap-4 bg-card rounded-2xl border border-border p-5 hover:border-gold/40 hover:shadow-lg transition-all duration-300 group">
                  <div className="w-11 h-11 rounded-xl bg-saffron/10 flex items-center justify-center shrink-0 group-hover:bg-saffron/20 transition-colors">
                    <t.icon size={20} className="text-saffron" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-foreground text-sm">{t.title}</h3>
                    <p className="text-muted-foreground text-xs">{t.desc}</p>
                  </div>
                  <ChevronRight size={16} className="text-muted-foreground group-hover:text-saffron transition-colors" />
                </Link>
              </ScrollReveal>
            ))}
          </div>

          {/* FAQs */}
          <ScrollReveal>
            <div className="max-w-3xl mx-auto">
              <h2 className="font-cinzel text-2xl font-bold text-foreground text-center mb-8">Frequently Asked Questions</h2>
              <Accordion type="single" collapsible className="space-y-3">
                {filtered.map((f, i) => (
                  <AccordionItem key={i} value={`faq-${i}`} className="bg-card rounded-xl border border-border px-5 data-[state=open]:border-gold/40">
                    <AccordionTrigger className="text-sm font-medium text-foreground hover:no-underline">{f.q}</AccordionTrigger>
                    <AccordionContent className="text-muted-foreground text-sm leading-relaxed">{f.a}</AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
              {filtered.length === 0 && <p className="text-center text-muted-foreground py-8">No results found. Try a different search term.</p>}
            </div>
          </ScrollReveal>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default HelpCenterPage;
