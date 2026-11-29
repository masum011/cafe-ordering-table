import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { queryClient } from '@cafe/shared/lib/queryClient.js';
import { ToastProvider } from '@cafe/shared/components/ui/ToastProvider.jsx';
import { useRealtimeSync } from '@cafe/shared/hooks/useRealtimeSync.js';
import { PRODUCTION_USER_APP_URL } from '@cafe/shared/lib/appUrls.js';
import { blockRefreshShortcuts } from '@cafe/shared/lib/blockRefreshShortcuts.js';

import { TableEntryRedirect, TableLandingPage } from './pages/TableLandingPage.jsx';
import { CustomerLayout } from './pages/CustomerLayout.jsx';
import { MenuPage } from './pages/MenuPage.jsx';
import { CartPage } from './pages/CartPage.jsx';
import { ActiveOrderPage } from './pages/ActiveOrderPage.jsx';
import { OrderHistoryPage } from './pages/OrderHistoryPage.jsx';

const ROUTE_SEO = {
  '/': {
    title: 'ApnaTea – Tea Shop & Coffee Shop in Chanchal, Malda',
    description:
      'Visit ApnaTea, your nearby tea shop and coffee shop on Ashapur Road, Chanchal, Malda. Order masala chai, cold coffee, shakes & drinks at outlet or local delivery.',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
  },
  '/menu': {
    title: 'ApnaTea Menu – Chai, Coffee, Shakes & Drinks | Chanchal',
    description:
      'Browse the full ApnaTea menu in Chanchal, Malda: Gur Chai, Masala Tea, Elaichi Tea, Adrak Tea, Hot & Cold Coffee, Shakes, Energy Drinks & Soft Drinks.',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
  },
  '/cart': {
    title: 'Your Cart | ApnaTea',
    description: 'Review your ApnaTea order items and send to the kitchen.',
    robots: 'noindex, nofollow',
  },
  '/active-order': {
    title: 'Live Order Tracking | ApnaTea',
    description: 'Track your live ApnaTea order status and bill summary.',
    robots: 'noindex, nofollow',
  },
  '/history': {
    title: 'Order History | ApnaTea',
    description: 'View your previous orders and receipts at ApnaTea.',
    robots: 'noindex, nofollow',
  },
};

function setMetaTag(selector, attrName, attrValue, content) {
  let el = document.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function useRouteSeo() {
  const { pathname } = useLocation();

  useEffect(() => {
    const config = ROUTE_SEO[pathname] || {
      title: 'ApnaTea – Tea Shop & Coffee Shop in Chanchal, Malda',
      description: ROUTE_SEO['/'].description,
      robots: pathname.startsWith('/table/') ? 'noindex, nofollow' : 'index, follow',
    };

    document.title = config.title;
    setMetaTag('meta[name="description"]', 'name', 'description', config.description);
    setMetaTag('meta[name="robots"]', 'name', 'robots', config.robots);
    setMetaTag('meta[property="og:title"]', 'property', 'og:title', config.title);
    setMetaTag('meta[property="og:description"]', 'property', 'og:description', config.description);
    setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', config.title);
    setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', config.description);

    const productionHost = new URL(PRODUCTION_USER_APP_URL).hostname.replace(/^www\./, '');
    const isProdDomain = window.location.hostname.replace(/^www\./, '') === productionHost;
    const baseOrigin = isProdDomain ? PRODUCTION_USER_APP_URL : window.location.origin;
    const canonicalUrl = `${baseOrigin}${pathname}`;

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);
    setMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  }, [pathname]);
}

function UserRoutes() {
  useRealtimeSync();
  useRouteSeo();

  return (
    <Routes>
      <Route path="/" element={<TableLandingPage />} />
      <Route path="/table/:tableNumber" element={<TableEntryRedirect />} />

      <Route element={<CustomerLayout />}>
        <Route path="/menu" element={<MenuPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/active-order" element={<ActiveOrderPage />} />
        <Route path="/history" element={<OrderHistoryPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  useEffect(() => {
    const unblockRefreshShortcuts = blockRefreshShortcuts();
    const handleVibrate = () => {
      if ('vibrate' in navigator) {
        navigator.vibrate(50);
      }
    };

    document.addEventListener('click', handleVibrate, true);
    return () => {
      unblockRefreshShortcuts();
      document.removeEventListener('click', handleVibrate, true);
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <BrowserRouter>
            <UserRoutes />
          </BrowserRouter>
        </ToastProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}
