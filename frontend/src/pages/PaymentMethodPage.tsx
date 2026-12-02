import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { ScrollReveal } from '@/components/ui/ScrollReveal';
import { CreditCard, Smartphone, Wallet, Shield } from 'lucide-react';

const methods = [
  { icon: Smartphone, title: 'Online payment', desc: 'The hosted checkout page shows the online payment methods available for your order.' },
  { icon: CreditCard, title: 'Payment confirmation', desc: 'BrajMart confirms online orders after receiving and verifying the payment status from the payment provider.' },
  { icon: Wallet, title: 'Cash on delivery', desc: 'COD is shown only when it is available for the selected items, order and delivery PIN code. Orders with Prasadam require online payment.' },
];

const PaymentMethodPage = () => (
  <div className="min-h-screen overflow-x-hidden bg-background pb-20 md:pb-0">
    <Navbar />

    <section className="relative bg-maroon-dark py-8 text-primary-foreground md:py-10">
      <div className="mx-auto w-full max-w-6xl px-3 text-center sm:px-4">
        <ScrollReveal>
          <p className="text-gold font-cinzel tracking-[0.2em] text-sm mb-4">PAYMENT METHODS</p>
          <h1 className="mb-4 font-cinzel text-[2rem] font-bold leading-tight text-white md:text-5xl">Payment Methods</h1>
          <p className="text-primary-foreground/70 max-w-xl mx-auto">Review the payment choices available for your order during checkout.</p>
        </ScrollReveal>
      </div>
    </section>

    <section className="bg-background py-10 sm:py-16">
      <div className="mx-auto w-full max-w-4xl px-3 sm:px-4">
        <div className="mb-10 grid gap-3 sm:mb-16 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
          {methods.map((m, i) => (
            <ScrollReveal key={m.title} delay={i * 0.08}>
              <div className="rounded-lg border border-border bg-card p-4 transition-all duration-300 hover:border-gold/40 hover:shadow-lg sm:rounded-2xl sm:p-6">
                <div className="w-12 h-12 rounded-xl bg-saffron/10 flex items-center justify-center mb-4">
                  <m.icon size={22} className="text-saffron" />
                </div>
                <h3 className="font-cinzel font-bold text-foreground mb-2">{m.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{m.desc}</p>
              </div>
            </ScrollReveal>
          ))}
        </div>

        <ScrollReveal>
          <div className="rounded-lg border border-border bg-pearl p-5 text-center sm:rounded-2xl sm:p-8">
            <Shield size={32} className="text-gold mx-auto mb-4" />
            <h2 className="font-cinzel text-xl font-bold text-foreground mb-3">Online payment checkout</h2>
            <p className="text-muted-foreground text-sm max-w-lg mx-auto leading-relaxed">
              When you choose online payment, enter payment details only on the hosted payment screen or in your payment app. The methods available for your order are shown during checkout.
            </p>
          </div>
        </ScrollReveal>
      </div>
    </section>

    <Footer />
  </div>
);

export default PaymentMethodPage;
