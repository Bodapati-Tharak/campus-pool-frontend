import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppLayout } from './layouts/AppLayout';
import { AdminPage } from './pages/AdminPage';
import { AssistantPage } from './pages/AssistantPage';
import { AuthPage } from './pages/AuthPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { DashboardPage } from './pages/DashboardPage';
import { DeliveryTrackingPage } from './pages/DeliveryTrackingPage';
import { FoodMenuPage } from './pages/FoodMenuPage';
import { LandingPage } from './pages/LandingPage';
import { OrderConfirmationPage } from './pages/OrderConfirmationPage';
import { OrdersPage } from './pages/OrdersPage';
import { PersonalCartPage } from './pages/PersonalCartPage';
import { PickupOTPPage } from './pages/PickupOTPPage';
import { PoolCreatePage } from './pages/PoolCreatePage';
import { PoolDetailPage } from './pages/PoolDetailPage';
import { PoolInvitePage } from './pages/PoolInvitePage';
import { PoolManagePage } from './pages/PoolManagePage';
import { PoolsPage } from './pages/PoolsPage';
import { ProfilePage } from './pages/ProfilePage';
import { RestaurantDetailPage } from './pages/RestaurantDetailPage';
import { RestaurantsPage } from './pages/RestaurantsPage';
import { SavingsPage } from './pages/SavingsPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { student, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm font-semibold text-[#0B4F2E]">
        Loading Campus Pool...
      </div>
    );
  }
  if (!student) {
    return <Navigate to="/auth" replace />;
  }
  return <>{children}</>;
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { student, loading } = useAuth();
  if (loading) return null;
  if (!student) return <Navigate to="/auth" replace />;
  if (student.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/login" element={<AuthPage defaultTab="login" />} />
          <Route path="/register" element={<AuthPage defaultTab="register" />} />

          <Route element={<AppLayout />}>
            <Route path="/restaurants" element={<RestaurantsPage />} />
            <Route path="/restaurants/:id" element={<RestaurantDetailPage />} />
            <Route path="/food-menu" element={<FoodMenuPage />} />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/pools"
              element={
                <ProtectedRoute>
                  <PoolsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/pools/create"
              element={
                <ProtectedRoute>
                  <PoolCreatePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/pools/invite"
              element={
                <ProtectedRoute>
                  <PoolInvitePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/pools/manage"
              element={
                <ProtectedRoute>
                  <PoolManagePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/pools/:id"
              element={
                <ProtectedRoute>
                  <PoolDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/cart"
              element={
                <ProtectedRoute>
                  <PersonalCartPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/checkout/:orderId"
              element={
                <ProtectedRoute>
                  <CheckoutPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/order-confirmation/:orderId"
              element={
                <ProtectedRoute>
                  <OrderConfirmationPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/delivery/:poolId"
              element={
                <ProtectedRoute>
                  <DeliveryTrackingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/pickup/:orderId"
              element={
                <ProtectedRoute>
                  <PickupOTPPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/savings"
              element={
                <ProtectedRoute>
                  <SavingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/orders"
              element={
                <ProtectedRoute>
                  <OrdersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/assistant"
              element={
                <ProtectedRoute>
                  <AssistantPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <AdminRoute>
                  <AdminPage />
                </AdminRoute>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
