import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@cafe/shared/lib/queryClient.js';
import { ToastProvider } from '@cafe/shared/components/ui/ToastProvider.jsx';
import { useRealtimeSync } from '@cafe/shared/hooks/useRealtimeSync.js';
import { blockRefreshShortcuts } from '@cafe/shared/lib/blockRefreshShortcuts.js';

import { AdminLoginPage } from './pages/AdminLoginPage.jsx';
import { AdminLayout } from './pages/AdminLayout.jsx';
import { AdminOverviewPage } from './pages/AdminOverviewPage.jsx';
import { AdminTablesPage } from './pages/AdminTablesPage.jsx';
import { AdminTableDetailPage } from './pages/AdminTableDetailPage.jsx';
import { AdminOrdersPage } from './pages/AdminOrdersPage.jsx';
import { AdminProductsPage } from './pages/AdminProductsPage.jsx';
import { AdminCategoriesPage } from './pages/AdminCategoriesPage.jsx';
import { AdminInvestmentsPage } from './pages/AdminInvestmentsPage.jsx';
import { AdminHistoryPage } from './pages/AdminHistoryPage.jsx';
import { AdminPaymentsPage } from './pages/AdminPaymentsPage.jsx';
import { AdminSettingsPage } from './pages/AdminSettingsPage.jsx';
import { AdminInstallPrompt } from './components/AdminInstallPrompt.jsx';

function AdminRoutes() {
  useRealtimeSync();

  return (
    <Routes>
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<AdminOverviewPage />} />
        <Route path="tables" element={<AdminTablesPage />} />
        <Route path="tables/:tableNumber" element={<AdminTableDetailPage />} />
        <Route path="orders" element={<AdminOrdersPage />} />
        <Route path="products" element={<AdminProductsPage />} />
        <Route path="categories" element={<AdminCategoriesPage />} />
        <Route path="investments" element={<AdminInvestmentsPage />} />
        <Route path="history" element={<AdminHistoryPage />} />
        <Route path="payments" element={<AdminPaymentsPage />} />
        <Route path="settings" element={<AdminSettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}

export default function App() {
  useEffect(() => blockRefreshShortcuts(), []);

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter>
          <AdminRoutes />
        </BrowserRouter>
        <AdminInstallPrompt />
      </ToastProvider>
    </QueryClientProvider>
  );
}
