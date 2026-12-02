import { Clock, IndianRupee, MapPin, Package, Shield, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { ScrollReveal } from '@/components/ui/ScrollReveal';
import { useSettingsStore } from '@/store/settingsStore';
import { formatPrice } from '@/utils/formatPrice';

const ShippingDeliveryPage = () => {
  const { settings } = useSettingsStore((state) => state);
  const freeShippingThreshold = Number(settings.freeShippingThreshold) > 0
    ? Number(settings.freeShippingThreshold)
    : 299;
  const shippingFee = Math.max(0, Number(settings.shippingFee) || 0);
  const deliveryMin = Math.max(1, Number(settings.deliveryEtaMinDays) || 3);
  const deliveryMax = Math.max(deliveryMin, Number(settings.deliveryEtaMaxDays) || 7);

  const policies = [
    {
      icon: Truck,
      title: 'Delivery estimate',
      desc: `Product pages show an estimate of ${deliveryMin}-${deliveryMax} working days after dispatch. Actual timing can vary by destination.`,
    },
    {
      icon: MapPin,
      title: 'PIN-code serviceability',
      desc: 'Enter your delivery PIN code at checkout to check whether service is available for your address.',
    },
    {
      icon: Package,
      title: 'Prasadam orders',
      desc: 'Orders that include Prasadam require online payment. Review the product listing and checkout details for your order.',
    },
    {
      icon: Clock,
      title: 'Order tracking',
      desc: 'Use the Track Order page to view the order and shipment status updates available for your purchase.',
    },
    {
      icon: IndianRupee,
      title: 'Shipping charges',
      desc: shippingFee === 0
        ? 'Standard shipping is free on all orders.'
        : `${formatPrice(shippingFee)} flat rate below ${formatPrice(freeShippingThreshold)}. Free standard shipping on orders of ${formatPrice(freeShippingThreshold)} or more.`,
    },
    {
      icon: Shield,
      title: 'Order total',
      desc: 'Cart and checkout show the current item subtotal, shipping and packaging charges, discounts and any applicable COD fee before order placement.',
    },
  ];

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <section className="relative bg-maroon-dark py-8 text-primary-foreground md:py-12">
        <div className="container mx-auto px-4 text-center">
          <ScrollReveal>
            <p className="mb-4 font-cinzel text-sm tracking-[0.2em] text-gold">DELIVERY INFORMATION</p>
            <h1 className="mb-4 font-cinzel text-3xl font-bold text-white md:text-5xl">Shipping & Delivery</h1>
            <p className="mx-auto max-w-2xl text-primary-foreground/75">
              Check delivery availability and the current charges for your address before placing an order.
            </p>
          </ScrollReveal>
        </div>
      </section>

      <main className="bg-background py-10 md:py-14">
        <div className="container mx-auto px-4">
          <div className="mx-auto grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {policies.map((item, index) => (
              <ScrollReveal key={item.title} delay={index * 0.04}>
                <article className="h-full rounded-2xl border border-border bg-card p-5 transition hover:border-gold/40 hover:shadow-md sm:p-6">
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-saffron/10">
                    <item.icon size={22} className="text-saffron" aria-hidden="true" />
                  </div>
                  <h2 className="mb-2 font-cinzel font-bold text-foreground">{item.title}</h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">{item.desc}</p>
                </article>
              </ScrollReveal>
            ))}
          </div>

          <ScrollReveal>
            <section className="mx-auto mt-8 max-w-5xl rounded-2xl border border-border bg-pearl p-5 sm:p-7">
              <h2 className="font-cinzel text-xl font-bold text-foreground">Before placing an order</h2>
              <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
                Review the product page estimate and use your delivery PIN code in checkout to check serviceability. The final payable amount is shown before you continue to payment.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link to="/products" className="rounded-lg bg-maroon px-4 py-2.5 text-sm font-bold text-white hover:bg-saffron">Browse products</Link>
                <Link to="/track-order" className="rounded-lg border border-border bg-card px-4 py-2.5 text-sm font-bold text-foreground hover:border-gold/50">Track an order</Link>
                <Link to="/contact" className="rounded-lg border border-border bg-card px-4 py-2.5 text-sm font-bold text-foreground hover:border-gold/50">Contact support</Link>
              </div>
            </section>
          </ScrollReveal>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default ShippingDeliveryPage;
