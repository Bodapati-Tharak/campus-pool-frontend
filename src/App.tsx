import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { UserContextProvider } from './context/UserContext';
import { AppLayout } from './layouts/AppLayout';
import { AdminPage } from './pages/AdminPage';
import { AssistantPage } from './pages/AssistantPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { DashboardPage } from './pages/DashboardPage';
import { DeliveryTrackingPage } from './pages/DeliveryTrackingPage';
import { FoodMenuPage } from './pages/FoodMenuPage';
import { NotificationsPage } from './pages/NotificationsPage';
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
import { SimulatorPage } from './pages/SimulatorPage';
import { UniversitiesPage } from './pages/UniversitiesPage';

export function App() {
  return (
    <UserContextProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/universities" element={<UniversitiesPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/restaurants" element={<RestaurantsPage />} />
            <Route path="/restaurants/:id" element={<RestaurantDetailPage />} />
            <Route path="/food-menu" element={<FoodMenuPage />} />

            <Route path="/pools" element={<PoolsPage />} />
            <Route path="/pools/create" element={<PoolCreatePage />} />
            <Route path="/pools/invite" element={<PoolInvitePage />} />
            <Route path="/pools/manage" element={<PoolManagePage />} />
            <Route path="/pools/:id" element={<PoolDetailPage />} />
            <Route path="/cart" element={<PersonalCartPage />} />
            <Route path="/checkout/:orderId" element={<CheckoutPage />} />
            <Route path="/order-confirmation/:orderId" element={<OrderConfirmationPage />} />
            <Route path="/delivery/:poolId" element={<DeliveryTrackingPage />} />
            <Route path="/pickup/:orderId" element={<PickupOTPPage />} />
            <Route path="/savings" element={<SavingsPage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/assistant" element={<AssistantPage />} />
            <Route path="/simulator" element={<SimulatorPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/admin" element={<AdminPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </UserContextProvider>
  );
}

export default App;
