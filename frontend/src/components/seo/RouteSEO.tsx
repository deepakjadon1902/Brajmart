import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import SEO from './SEO';
import { breadcrumbSchema } from '@/lib/seo';
import { publishGooglePageView } from '@/lib/googleCommerce';

const routeMeta: Record<string, { title: string; description: string; label: string }> = {
  '/customer-service': {
    title: 'Customer Service | BrajMart Support',
    description: 'Contact BrajMart customer service for help with orders, delivery, returns, refunds, payments and product questions.',
    label: 'Customer Service',
  },
  '/shipping-delivery': {
    title: 'Shipping and Delivery Policy | BrajMart',
    description: 'Check delivery serviceability, current shipping charges and delivery estimates for BrajMart orders.',
    label: 'Shipping and Delivery',
  },
  '/return-policy': {
    title: 'Return and Refund Policy | BrajMart',
    description: 'Review BrajMart return eligibility, non-returnable products, refund information and support steps for damaged or incorrect orders.',
    label: 'Return Policy',
  },
  '/privacy-policy': {
    title: 'Privacy Policy | BrajMart',
    description: 'Learn how BrajMart collects, uses, protects and retains customer information for accounts, orders, delivery and support.',
    label: 'Privacy Policy',
  },
  '/payment-method': {
    title: 'Payment Methods | BrajMart',
    description: 'Review online payment options and cash-on-delivery availability for BrajMart orders.',
    label: 'Payment Methods',
  },
  '/terms': {
    title: 'Terms and Conditions | BrajMart',
    description: 'Read the terms governing BrajMart accounts, products, payments, orders, delivery, returns, intellectual property and website use.',
    label: 'Terms and Conditions',
  },
};

const RouteSEO = () => {
  const { pathname } = useLocation();
  const previousPath = useRef('');
  const trackedCurrentRoute = useRef(false);
  const meta = routeMeta[pathname];

  useEffect(() => {
    trackedCurrentRoute.current = false;
    const publish = () => {
      window.__brajmartTrackMetaPageView?.();
      if (trackedCurrentRoute.current) return;
      const published = publishGooglePageView(pathname, document.title, {
        firstTrackedPage: !previousPath.current,
        previousPath: previousPath.current,
      });
      if (published) {
        previousPath.current = pathname;
        trackedCurrentRoute.current = true;
      }
    };
    const frame = window.requestAnimationFrame(publish);
    window.addEventListener('brajmart:consent-updated', publish);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('brajmart:consent-updated', publish);
    };
  }, [pathname]);

  if (!meta) return null;
  return (
    <SEO
      title={meta.title}
      description={meta.description}
      path={pathname}
      schema={breadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: meta.label, path: pathname },
      ])}
    />
  );
};

export default RouteSEO;
