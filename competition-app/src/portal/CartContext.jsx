import React, { createContext, useContext, useEffect, useState } from 'react';

const CartContext = createContext(null);
const KEY = 'notelab_learn_cart';

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || [];
    } catch {
      return [];
    }
  });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(items));
  }, [items]);

  const add = (course) => {
    setItems((prev) => (prev.some((item) => item.courseCode === course.courseCode) ? prev : [...prev, course]));
    setOpen(true);
  };
  const remove = (courseCode) => setItems((prev) => prev.filter((item) => item.courseCode !== courseCode));
  const clear = () => setItems([]);

  return (
    <CartContext.Provider value={{ items, add, remove, clear, open, setOpen }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
