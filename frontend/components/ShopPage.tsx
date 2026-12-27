'use client';

import { useEffect } from 'react';
import RegistrationModal from './conference/RegistrationModal';
import { HubFooter, HubNav } from './landing/HubChrome';
import { landingFonts } from './landing/fonts';
import CartButton from './shop/CartButton';
import ShopStage from './shop/ShopStage';
import { ShopCatalog, publicShopRoutes } from './shop/ShopViews';
import { useShopCart } from './shop/useShopCart';
import { apiUrl } from '../lib/api';
import { errorMessage, toast } from '../lib/toast';

const steps = [
  { title: 'Pick your colour and size', text: 'Add what you want to your cart. No account needed yet.' },
  { title: 'Pay securely online', text: 'Sign in at checkout and pay with Paystack.' },
  { title: 'Collect at the conference store', text: 'Show your pickup QR code and take your order home.' },
];

export default function ShopPage() {
  const shop = useShopCart();
  const { products, setCart, total, count } = shop;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reference = params.get('reference');
    const token = window.localStorage.getItem('jan-conf-session');
    if (params.get('payment') !== 'success' || !reference || !token) return;
    toast.info('Confirming your payment…', { id: 'payment' });
    void fetch(apiUrl(`/shop/orders/${encodeURIComponent(reference)}/verify`), { headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } })
      .then(async (response) => { const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.message || data.errors?.payment?.[0] || 'Payment verification failed.'); return data; })
      .then((data) => { setCart({}); toast.success(`Your pickup code is ${data.order.pickup_code}.`, { id: 'payment', title: 'Payment confirmed', duration: 10000 }); window.history.replaceState({}, '', '/shop'); })
      .catch((error) => toast.error(errorMessage(error, 'Payment verification failed.'), { id: 'payment', title: 'Payment not confirmed' }));
  }, [setCart]);

  return <main className="miv-hub">
    <RegistrationModal />
    <CartButton count={count} corner="bottom" />
    <div className={landingFonts}>
      <HubNav compact />
      <ShopStage products={products} count={count} total={total} />
      <section className="mx-auto w-full max-w-[1440px] px-5 py-14 sm:px-10 sm:py-20 lg:px-[72px] lg:py-24">
        <h2 className="m-0 mb-6 !font-display text-[32px] font-normal uppercase leading-[1.1] text-[#00203f] sm:text-[40px] lg:mb-8 lg:text-[min(3.6vw,52px)]">The collection</h2>
        <ShopCatalog shop={shop} routes={publicShopRoutes} />
      </section>
      <section className="bg-[#dfeaf5]">
        <div className="mx-auto w-full max-w-[1440px] px-5 py-14 sm:px-10 lg:px-[72px] lg:py-20">
          <h2 className="m-0 !font-display text-[28px] font-normal uppercase leading-[1.1] text-[#00203f] sm:text-[36px]">From cart to conference</h2>
          <ol className="m-0 mt-7 grid list-none gap-7 p-0 md:grid-cols-3 md:gap-10">
            {steps.map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span aria-hidden="true" className="font-display text-[54px] leading-none text-[#c8322a]">{index + 1}</span>
                <div><h3 className="m-0 text-[19px] font-semibold leading-[1.3] text-[#00203f]">{step.title}</h3><p className="m-0 mt-1 text-base leading-[1.55] text-[#3b4553]">{step.text}</p></div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
    <HubFooter />
  </main>;
}
