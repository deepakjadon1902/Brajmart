import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { ScrollReveal } from '@/components/ui/ScrollReveal';
import { MapPin, Phone, Mail, Clock } from 'lucide-react';
import SEO from '@/components/seo/SEO';
import { breadcrumbSchema } from '@/lib/seo';

const contactInfo = [
  { icon: MapPin, title: 'Visit Us', lines: ['BrajMart EcomTech LLP', 'Keshav Kunj, Near ISKCON Temple, Raman Reti', 'Vrindavan, Mathura ', 'Uttar Pradesh — 281121, India'] },
  { icon: Phone, title: 'Call Us', lines: [ '+91 9634359003', 'Mon–Sat, 9:00 AM – 7:00 PM IST'] },
  { icon: Mail, title: 'Email Us', lines: ['Orders Related Queries - orders@brajmart.com', 'Product Support & Assistance - support@brajmart.com', 'Business & Partnership Inquiries - business@brajmart.com'] },
  { icon: Clock, title: 'Working Hours', lines: ['Monday – Saturday', '9:00 AM – 7:00 PM IST', 'Sunday: Closed (Ekadashi seva)'] },
];

const ContactPage = () => {
  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Contact Brajmart | Spiritual Store in Vrindavan"
        description="Contact Brajmart for orders, product questions and support. Reach our Vrindavan-based team by phone, email or visit details."
        path="/contact"
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Contact', path: '/contact' },
          ]),
        ]}
      />
      <Navbar />

      <section className="relative bg-maroon-dark text-primary-foreground py-6 md:py-10">
        <div className="container mx-auto px-4 text-center">
          <ScrollReveal>
            <p className="text-gold font-cinzel tracking-[0.2em] text-sm mb-4">GET IN TOUCH</p>
            <h1 className="font-cinzel text-3xl md:text-5xl font-bold mb-4 text-white">Contact Us</h1>
            <p className="text-primary-foreground/70 max-w-xl mx-auto">We'd love to hear from you. Reach out for orders, queries, or just to say Hare Krishna!</p>
          </ScrollReveal>
        </div>
      </section>

      {/* Contact Info Cards */}
      <section className="py-16 bg-background">
        <div className="container mx-auto px-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
            {contactInfo.map((c, i) => (
              <ScrollReveal key={c.title} delay={i * 0.08}>
                <div className="bg-card rounded-2xl border border-border p-6 text-center hover:border-gold/40 hover:shadow-lg transition-all duration-300">
                  <div className="w-12 h-12 rounded-full bg-saffron/10 flex items-center justify-center mx-auto mb-4">
                    <c.icon size={20} className="text-saffron" />
                  </div>
                  <h3 className="font-cinzel font-bold text-foreground mb-3">{c.title}</h3>
                  {c.lines.map((line) => {
                    if (c.title === 'Call Us' && line.startsWith('+')) {
                      return <a key={line} href={`tel:${line.replace(/[^\d+]/g, '')}`} className="block text-sm text-muted-foreground underline underline-offset-2 hover:text-saffron">{line}</a>;
                    }
                    if (c.title === 'Email Us') {
                      const match = line.match(/^(.*?\s-\s)([^\s@]+@[^\s@]+\.[^\s@]+)$/);
                      if (match) return <p key={line} className="text-muted-foreground text-sm">{match[1]}<a href={`mailto:${match[2]}`} className="underline underline-offset-2 hover:text-saffron">{match[2]}</a></p>;
                    }
                    return <p key={line} className="text-muted-foreground text-sm">{line}</p>;
                  })}
                </div>
              </ScrollReveal>
            ))}
          </div>

          {/* Direct support links are used here because no contact-message endpoint exists. */}
          <ScrollReveal>
            <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-card p-6 text-center sm:p-8">
              <div className="flex items-center justify-center gap-3">
                <Mail size={24} className="text-saffron" aria-hidden="true" />
                <h2 className="font-cinzel text-xl font-bold text-foreground">Contact the right BrajMart team</h2>
              </div>
              <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground">Choose an email link above to open a draft in your email app. Your message is sent only when you send that draft.</p>
              <a href="mailto:support@brajmart.com" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-maroon px-5 text-sm font-bold text-white transition hover:bg-saffron focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">Email product support</a>
            </div>
          </ScrollReveal>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default ContactPage;
