import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CreditCard, XCircle, Loader2 } from 'lucide-react';
import { fetchPaymentStatus, resumeCashfreeCheckout, trackOrder } from '@/lib/api';
import { launchCashfree } from '@/lib/onlinePayment';
import { clearCheckoutDraft } from '@/lib/checkoutDraft';
import { useCartStore } from '@/store/cartStore';
import { formatPrice } from '@/utils/formatPrice';
import { toast } from 'sonner';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import OrderSuccessCard from '@/components/orders/OrderSuccessCard';

type PaymentStatusResponse = {
  canResume?: boolean;
  status?: 'paid' | 'pending' | 'failed' | null;
  orderId?: number | null;
  amount?: number | string | null;
  method?: string | null;
  paymentId?: string | null;
  failureReason?: 'expired' | 'provider_failed' | string;
  customerPhone?: string | null;
  items?: OrderItem[];
};

type OrderItem = {
  productId?: string | number;
  id?: string | number;
  _id?: string | number;
  slug?: string;
  name?: string;
  price?: number | string;
  quantity?: number | string;
  image?: string;
};

type TrackedOrder = {
  items?: OrderItem[];
  trackingId?: string | null;
  estimatedDelivery?: string | null;
};

const PaymentStatusPage = () => {
  const { token } = useParams();
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [canResume, setCanResume] = useState(false);
  const [status, setStatus] = useState<'paid' | 'pending' | 'failed' | null>(null);
  const [orderId, setOrderId] = useState<number | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  const [method, setMethod] = useState<string | null>(null);
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [failureReason, setFailureReason] = useState<string | null>(null);
  const [customerPhone, setCustomerPhone] = useState<string | null>(null);
  const [orderItems, setOrderItems] = useState<OrderItem[] | null>(null);
  const [trackingId, setTrackingId] = useState<string | null>(null);
  const [estimatedDelivery, setEstimatedDelivery] = useState<string | null>(null);
  const clearCart = useCartStore((state) => state.clearCart);
  const canResumeCashfree = status === 'pending' && canResume && method?.toLowerCase() === 'cashfree';
  const closedCashfree = status === 'failed' && method?.toLowerCase() === 'cashfree' && failureReason !== 'provider_failed';

  useEffect(() => {
    let active = true;
    setLoading(true);
    setCanResume(false);
    setStatus(null);
    setOrderId(null);
    setOrderItems(null);
    setMethod(null);
    setAmount(null);
    setPaymentId(null);
    setFailureReason(null);
    setCustomerPhone(null);
    setTrackingId(null);
    setEstimatedDelivery(null);
    const load = async () => {
      if (!token) return;
      try {
        const data = await fetchPaymentStatus(token) as PaymentStatusResponse;
        if (!active) return;
        setStatus(data.status || null);
        setCanResume(data.canResume === true);
        setOrderId(data.orderId || null);
        setAmount(data.amount === null || data.amount === undefined ? null : Number(data.amount));
        setMethod(data.method || null);
        setPaymentId(data.paymentId || null);
        setFailureReason(data.failureReason || null);
        setCustomerPhone(data.customerPhone || null);
        if (Array.isArray(data.items)) setOrderItems(data.items);
      } catch {
        if (active) setStatus('pending');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, [token]);

  useEffect(() => {
    if (!token || status !== 'pending' || retrying) return;
    let active = true;
    let timer: number;
    const delay = canResume ? 5000 : 2000;
    const check = async () => {
      try {
        const data = await fetchPaymentStatus(token) as PaymentStatusResponse;
        if (!active) return;
        setStatus(data.status || null);
        setCanResume(data.canResume === true);
        setOrderId(data.orderId || null);
        setAmount(data.amount === null || data.amount === undefined ? null : Number(data.amount));
        setMethod(data.method || null);
        setPaymentId(data.paymentId || null);
        setFailureReason(data.failureReason || null);
        setCustomerPhone(data.customerPhone || null);
        if (Array.isArray(data.items)) setOrderItems(data.items);
      } catch {
        // ignore polling errors
      } finally {
        if (active) timer = window.setTimeout(check, delay);
      }
    };
    timer = window.setTimeout(check, delay);
    return () => { active = false; window.clearTimeout(timer); };
  }, [token, status, retrying, canResume]);

  useEffect(() => {
    let active = true;
    const loadOrder = async () => {
      if (!orderId || orderItems !== null) return;
      try {
        const order = await trackOrder(orderId) as TrackedOrder;
        if (!active) return;
        setOrderItems(Array.isArray(order?.items) ? order.items : []);
        setTrackingId(order?.trackingId || null);
        setEstimatedDelivery(order?.estimatedDelivery || null);
      } catch {
        if (active) setOrderItems([]);
      }
    };
    if (status === 'paid' && orderId) loadOrder();
    return () => { active = false; };
  }, [status, orderId, orderItems]);

  useEffect(() => {
    if (status === 'paid') {
      clearCart();
      clearCheckoutDraft();
      try {
        sessionStorage.removeItem('brajmart-checkout-idempotency');
      } catch {
        // ignore storage errors
      }
    }
  }, [status, clearCart]);

  const handleResumePayment = async () => {
    if (!token || retrying || !canResumeCashfree) return;
    setRetrying(true);
    try {
      await launchCashfree(await resumeCashfreeCheckout(token));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      toast.error(message || 'Unable to continue payment. Please try again.');
    } finally {
      // Recheck eligibility after a close, blocked redirect or in-place
      // completion. A pending bank attempt must not expose a second payment.
      setCanResume(false);
      setRetrying(false);
    }
  };

  if (!loading && status === 'paid') {
    return (
      <div className="min-h-screen overflow-x-hidden bg-background pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">
        <Navbar />
        <section className="px-2.5 py-5 sm:px-4 sm:py-10 lg:py-12">
          <OrderSuccessCard
            orderId={orderId}
            amount={amount}
            method={method || 'Online payment'}
            paymentId={paymentId}
            trackingId={trackingId}
            estimatedDelivery={estimatedDelivery}
            items={orderItems}
            secureLabel="Payment verified and order confirmed"
          />
        </section>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-background pb-20 md:pb-0">
      <Navbar />
      <section className="px-3 py-10 sm:px-4 sm:py-16">
        <div className="mx-auto w-full max-w-xl">
          <div className="rounded-lg border border-border bg-card p-5 text-center shadow-sm sm:rounded-3xl sm:p-8">
            {loading ? (
              <div className="space-y-4">
                <Loader2 size={40} className="mx-auto text-saffron animate-spin" />
                <p className="text-muted-foreground text-sm">Checking payment status...</p>
              </div>
            ) : status === 'pending' ? (
              <>
                <Loader2 size={56} className="mx-auto text-saffron animate-spin mb-4" />
                <h1 className="mb-2 font-cinzel text-[1.65rem] font-bold leading-tight sm:text-2xl">Payment Pending</h1>
                <p className="text-muted-foreground text-sm">
                  {canResumeCashfree
                    ? 'You can continue this order with Cashfree. If money was debited, contact support before trying again.'
                    : 'We are verifying your payment. This may take a few minutes.'}
                </p>
                {canResumeCashfree && (
                  <p className="mt-3 text-sm text-muted-foreground">
                    If UPI won’t open inside an app, use the app’s menu to open this page in Chrome or Safari.
                  </p>
                )}
                {retrying && (
                  <a className="mt-3 inline-block text-sm font-semibold underline" href={window.location.pathname}>
                    Check payment status
                  </a>
                )}
              </>
            ) : (
              <>
                <XCircle size={56} className="mx-auto text-red-500 mb-4" />
                <h1 className="mb-2 font-cinzel text-[1.65rem] font-bold leading-tight sm:text-2xl">
                  {closedCashfree ? 'Checkout closed' : 'Payment Failed'}
                </h1>
                <p className="text-muted-foreground text-sm">
                  {closedCashfree
                    ? 'This Cashfree checkout expired without a captured payment. If money was debited, contact support before trying again. Otherwise, return to checkout to place a new order.'
                    : 'The payment was not completed. If money was debited, contact support before trying again.'}
                </p>
              </>
            )}

            <div className="mt-6 space-y-2 text-sm">
              {orderId && (
                <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
                  <span className="text-muted-foreground">Order ID:</span>
                  <span className="break-all font-mono text-saffron">{orderId}</span>
                </div>
              )}
              {amount !== null && (
                <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
                  <span className="text-muted-foreground">Amount:</span>
                  <span className="font-semibold">{formatPrice(amount)}</span>
                </div>
              )}
              {method && (
                <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
                  <span className="text-muted-foreground">Method:</span>
                  <span className="break-all font-medium">{method}</span>
                </div>
              )}
            </div>

            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
              <Link to="/track-orders" className="flex min-h-11 items-center justify-center rounded-xl border border-border px-5 py-2.5 text-sm font-medium transition-colors hover:bg-muted">
                Track Order
              </Link>
              {canResumeCashfree ? (
                <button
                  type="button"
                  onClick={handleResumePayment}
                  disabled={retrying}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gold-gradient px-5 py-2.5 text-sm font-bold text-maroon-dark shimmer disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {retrying ? <Loader2 size={16} className="animate-spin" /> : <CreditCard size={16} />}
                  {retrying ? 'Opening checkout...' : 'Continue with Cashfree'}
                </button>
              ) : (
                <Link to={status === 'pending' ? '/' : '/checkout'} className="flex min-h-11 items-center justify-center rounded-xl bg-gold-gradient px-5 py-2.5 text-sm font-bold text-maroon-dark shimmer">
                  {status === 'pending' ? 'Back to Home' : 'Back to Checkout'}
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
};

export default PaymentStatusPage;
