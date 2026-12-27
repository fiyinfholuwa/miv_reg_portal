'use client';

import { useMemo } from 'react';
import { ShoppingCart } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { naira } from '../landing/hub-data';
import { CartView, ProductDetail, ShopCatalog, ShopLink, type ShopRoutes } from './ShopViews';
import { useShopCart } from './useShopCart';

type Props = {
  view: 'catalog' | 'cart' | 'product';
  productSlug?: string;
  /** Dashboard navigation (keeps the dashboard shell mounted). */
  go: (href: string) => void;
};

/**
 * The shop inside the signed-in dashboard: catalog, product and cart with
 * Paystack checkout, without the public site's navigation. Uses the same
 * account cart as the public /shop pages.
 */
export default function InAppShop({ view, productSlug, go }: Props) {
  const shop = useShopCart();
  const routes = useMemo<ShopRoutes>(() => ({
    shop: '/dashboard/shop',
    cart: '/dashboard/shop/cart',
    product: (slug, color) => `/dashboard/shop/${slug}${color ? `?color=${encodeURIComponent(color)}` : ''}`,
    navigate: go,
  }), [go]);

  return (
    <div className="grid gap-5">
      {view !== 'cart' && (
        <div className="flex items-center justify-between gap-4">
          <p className="max-w-prose text-[15px] leading-6 text-muted-foreground">Pay online, then collect at the venue with your pickup code.</p>
          <Button variant="outline" asChild><ShopLink href={routes.cart} routes={routes} aria-label={`Open cart, ${shop.count} item${shop.count === 1 ? '' : 's'}`}><ShoppingCart aria-hidden="true" />{shop.count > 0 ? naira(shop.total) : 'Cart'}{shop.count > 0 && <Badge>{shop.count}</Badge>}</ShopLink></Button>
        </div>
      )}

      {view === 'catalog' && <ShopCatalog shop={shop} routes={routes} variant="app" />}
      {view === 'product' && productSlug && <ProductDetail shop={shop} slug={productSlug} routes={routes} variant="app" />}
      {view === 'cart' && <CartView shop={shop} routes={routes} variant="app" />}
    </div>
  );
}
