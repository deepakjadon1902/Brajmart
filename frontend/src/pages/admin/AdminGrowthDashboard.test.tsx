import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useAdminStore } from '@/store/adminStore';
import AdminLayout from './AdminLayout';
import AdminGrowthDashboard from './AdminGrowthDashboard';

const GrowthRoute = () => (
  <MemoryRouter initialEntries={['/admin/growth']}>
    <Routes>
      <Route path="/admin/*" element={<AdminLayout />}>
        <Route path="growth" element={<AdminGrowthDashboard />} />
      </Route>
      <Route path="/admin/login" element={<p>Admin sign in</p>} />
    </Routes>
  </MemoryRouter>
);

afterEach(() => {
  cleanup();
  useAdminStore.setState({ isAdminAuthenticated: false, adminEmail: null, token: null });
  localStorage.removeItem('brajmart-admin');
});

it('redirects unauthenticated visitors away from the internal growth dashboard', async () => {
  useAdminStore.setState({ isAdminAuthenticated: false, adminEmail: null, token: null });
  render(<GrowthRoute />);
  expect(await screen.findByText('Admin sign in')).toBeTruthy();
  expect(screen.queryByText('Growth reporting readiness')).toBeNull();
});

it('shows explicit unavailable-data states without fabricated metrics for an admin', () => {
  useAdminStore.setState({ isAdminAuthenticated: true, adminEmail: 'owner', token: 'test-only' });
  render(<GrowthRoute />);
  expect(screen.getByText('Growth reporting readiness')).toBeTruthy();
  expect(screen.getByText('Not connected')).toBeTruthy();
  expect(screen.getByText(/No connected-account data has been imported/)).toBeTruthy();
  expect(screen.queryByText(/\b(?:\d+,?)+\s*(?:clicks|impressions|orders|revenue)\b/i)).toBeNull();
});
