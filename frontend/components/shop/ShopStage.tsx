'use client';

import Link from 'next/link';
import { useState } from 'react';
import { naira } from '../landing/hub-data';
import { publicShopRoutes } from './ShopViews';
import { photoSet } from '../../lib/photos';
import { productColors, productImage, productSizes, productSlug, type ShopProduct } from '../../lib/shop';

/**
 * The shop's opening: one product on stage at a time. Choosing another product
 * or colour wipes the new photo over the last one.
 */
export default function ShopStage({ products, count, total }: { products: ShopProduct[]; count: number; total: number }) {
  const lineup = products.slice(0, 5);
  const [chosen, setChosen] = useState({ index: 0, color: '' });
  const [previous, setPrevious] = useState('');
  const product = lineup[chosen.index] ?? lineup[0];
  if (!product) return null;
  const colors = productColors(product);
  const color = colors.some((option) => option.name === chosen.color) ? chosen.color : colors[0]?.name ?? '';
  const image = productImage(product, color);
  const soldOut = product.stock === 0;
  const show = (index: number, nextColor = '') => { setPrevious(image); setChosen({ index, color: nextColor }); };
  const sizes = '(min-width: 1024px) 56vw, 100vw';

  return (
    <section className="relative isolate overflow-hidden bg-[#06142b] text-white">
      <span aria-hidden="true" className="miv-strip absolute inset-y-0 right-[-8%] -z-10 w-[44%] bg-[#0f5596]" />
      <span aria-hidden="true" className="miv-strip absolute inset-y-0 right-[37.5%] -z-10 w-[7%] bg-[#a3211b] [animation-delay:.12s]" />
      <div className="mx-auto grid w-full max-w-[1440px] gap-8 px-5 pb-12 pt-24 sm:px-10 sm:pt-32 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:items-center lg:gap-14 lg:px-[72px] lg:pb-16">
        <div className="contents lg:block">
          <div>
            <h1 className="m-0 !font-display text-[46px] font-normal uppercase leading-[1.08] sm:text-[64px] lg:text-[min(5.6vw,84px)]">Wear the vision</h1>
            <p className="m-0 mt-3 max-w-[420px] text-[17px] leading-[1.6] text-[#c9d8e8]">Pay online and collect your order at the conference store.</p>
          </div>
          <div className="order-last lg:mt-8 lg:border-t lg:border-white/20 lg:pt-7">
            <div aria-live="polite">
              <h2 className="m-0 text-[24px] font-semibold leading-[1.2] lg:text-[28px]">{product.name}</h2>
              <p className="m-0 mt-1 font-display text-[26px] tabular-nums leading-[1.2] text-[#ff8d80]">{naira(product.price)}</p>
              {product.description && <p className="m-0 mt-2 max-w-[420px] text-base leading-[1.55] text-[#c9d8e8]">{product.description}</p>}
            </div>
            {colors.length > 1 && (
              <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Colour">
                {colors.map((option) => (
                  <button key={option.name} type="button" aria-pressed={option.name === color} onClick={() => { if (option.name !== color) show(chosen.index, option.name); }} className={`flex items-center gap-2 border-2 py-1.5 pl-2 pr-3.5 text-[15px] font-semibold transition-colors ${option.name === color ? 'border-white' : 'border-white/25 hover:border-white/60'}`}>
                    <span aria-hidden="true" className="h-5 w-5 rounded-full border border-white/50" style={{ background: option.hex }} />{option.name}
                  </button>
                ))}
              </div>
            )}
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link href={publicShopRoutes.product(productSlug(product.name), color)} className="-skew-x-6 bg-[#c8322a] px-8 py-4 font-bold text-white transition-colors duration-300 hover:bg-white hover:text-[#06142b]"><span className="block skew-x-6">{soldOut ? 'View product' : productSizes(product).length ? 'Choose size' : 'Buy this'}</span></Link>
              <Link href="/shop/cart" className="font-semibold underline decoration-white/35 decoration-2 underline-offset-[6px] transition hover:decoration-white">{count ? `Cart: ${count} item${count === 1 ? '' : 's'}, ${naira(total)}` : 'View cart'}</Link>
            </div>
          </div>
        </div>
        <div className="min-w-0">
          <div className="relative aspect-[3/2] overflow-hidden bg-[#f4eddc] shadow-[0_24px_60px_rgba(0,8,24,.45)]">
            {previous && <img src={previous} {...photoSet(previous, sizes)} alt="" className="absolute inset-0 h-full w-full object-cover" />}
            <img key={image} src={image} {...photoSet(image, sizes)} alt={`${product.name}${color ? ` in ${color}` : ''}`} fetchPriority="high" className={`absolute inset-0 h-full w-full object-cover ${previous ? 'miv-stage-in' : ''}`} />
            {(soldOut || product.tag) && <span className="absolute left-0 top-5 bg-white px-4 py-1.5 text-[15px] font-semibold text-[#00203f]">{soldOut ? 'Sold out' : product.tag}</span>}
          </div>
          {lineup.length > 1 && (
            <div className="mt-3 grid gap-3" style={{ gridTemplateColumns: `repeat(${lineup.length}, minmax(0, 1fr))` }} role="group" aria-label="Products">
              {lineup.map((item, index) => {
                const active = item === product;
                return (
                  <button key={item.id ?? item.name} type="button" aria-pressed={active} aria-label={`Show ${item.name}`} onClick={() => { if (!active) show(index); }} className={`relative aspect-[3/2] overflow-hidden bg-[#f4eddc] transition-opacity duration-300 after:absolute after:inset-0 after:border-[3px] after:transition-colors ${active ? 'after:border-[#c8322a]' : 'opacity-75 after:border-transparent hover:opacity-100'}`}>
                    <img src={productImage(item)} {...photoSet(productImage(item), '18vw')} alt="" className="h-full w-full object-cover" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
