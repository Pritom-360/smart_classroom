import React from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { useCart } from '../portal/CartContext';
import { taka } from '../portal/client';

export default function CartDrawer() {
  const cart = useCart();
  if (!cart?.open) return null;
  const total = cart.items.reduce((sum, item) => sum + Number(item.price || 0), 0);

  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-black/40" onClick={() => cart.setOpen(false)}>
      <aside
        className="h-full w-full max-w-md bg-[#FDFBF7] dark:bg-[#19191B] border-l border-[#1F1B16]/10 dark:border-[#EDEDED]/10 p-5 flex flex-col"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl">Cart</h2>
          <button type="button" aria-label="Close cart" onClick={() => cart.setOpen(false)} className="w-9 h-9 rounded-lg hover:bg-[#EFE9DF] dark:hover:bg-[#232325]">
            <X className="w-4 h-4 mx-auto" />
          </button>
        </div>
        <div className="mt-4 flex-1 overflow-auto space-y-3">
          {!cart.items.length && <p className="text-sm text-[#7B7266]">Your cart is empty.</p>}
          {cart.items.map((item) => (
            <div key={item.courseCode} className="border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-xl p-3 flex justify-between gap-3">
              <div>
                <p className="font-medium">{item.title}</p>
                <p className="text-xs text-[#7B7266]">{item.courseCode}</p>
              </div>
              <div className="text-right">
                <p>{taka(item.price)}</p>
                <button type="button" className="text-xs text-[#DC2626]" onClick={() => cart.remove(item.courseCode)}>
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
        <div className="pt-4 border-t border-[#1F1B16]/10 dark:border-[#EDEDED]/10 space-y-3">
          <p className="flex justify-between font-medium"><span>Total</span><span>{taka(total)}</span></p>
          <Link
            to="/cart"
            onClick={() => cart.setOpen(false)}
            className="h-11 rounded-lg bg-[#0F766E] text-[#FDFBF7] dark:bg-[#EDEDED] dark:text-[#141415] flex items-center justify-center font-medium"
          >
            Checkout
          </Link>
        </div>
      </aside>
    </div>
  );
}
