import { ScrollReveal } from '../ui/ScrollReveal';
import { Star } from 'lucide-react';
import { testimonials } from '@/data/mockData';

const Testimonials = () => {
  if (!testimonials || testimonials.length === 0) return null;
  return (
  <section className="py-12 md:py-18 bg-card">
    <div className="container mx-auto px-4">
      <ScrollReveal>
        <div className="flex items-center justify-center gap-3 mb-4">
          <span className="h-px w-12 bg-gold/40" />
          <span className="text-gold text-2xl">✾</span>
          <span className="h-px w-12 bg-gold/40" />
        </div>
        <h2 className="font-cinzel text-2xl md:text-3xl font-bold text-maroon text-center mb-2">
          Customer reviews
        </h2>
        <p className="text-center text-muted-foreground text-sm mb-8">
          Reviews are shown here when customer submissions are available.
        </p>
      </ScrollReveal>

      {/* Reviews grid */}
      <div className="grid md:grid-cols-3 gap-4 sm:gap-5 max-w-5xl mx-auto">
        {testimonials.slice(0, 3).map((t, i) => (
          <ScrollReveal key={t.id} delay={i * 0.1}>
            <div className="p-5 rounded-2xl bg-pearl border border-border border-l-4 border-l-gold shadow-sm">
              <div className="flex gap-0.5 mb-2">
                {Array.from({ length: t.rating }).map((_, j) => (
                  <Star key={j} size={13} className="fill-gold text-gold" />
                ))}
              </div>
              <p className="text-sm italic text-foreground leading-relaxed mb-3">"{t.text}"</p>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-gold-gradient flex items-center justify-center text-maroon-dark text-xs font-bold">
                  {t.name[0]}
                </div>
                <div>
                  <span className="block text-xs font-semibold text-foreground">{t.name}</span>
                  <span className="text-[0.65rem] text-muted-foreground">{t.city}</span>
                </div>
              </div>
            </div>
          </ScrollReveal>
        ))}
      </div>
    </div>
  </section>
  );
};

export default Testimonials;
