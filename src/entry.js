import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster, toast } from 'sonner';

performance.mark('sonner-loaded');

globalThis.showToast = () => {
  createRoot(document.querySelector('#toaster')).render(createElement(Toaster));
  toast('Hello');
};
