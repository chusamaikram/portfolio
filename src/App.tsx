import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from './context/AuthContext.jsx';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
import GuestRoute from './routes/GuestRoute.jsx';
import HomePage from './features/home/HomePage.jsx';

const LoginPage = lazy(() => import('./features/auth/LoginPage.jsx'));
const AdminDashboard = lazy(() => import('./features/dashboard/AdminDashboard.jsx'));
const NotFoundPage = lazy(() => import('./features/notfound/NotFoundPage.jsx'));

const RouteLoader = () => (
  <div className="min-h-screen bg-[#050814] flex items-center justify-center">
    <div className="w-10 h-10 rounded-full border-2 border-t-cyan-400 border-r-transparent border-b-cyan-500 border-l-transparent animate-spin" />
  </div>
);

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<RouteLoader />}>
          <Routes>
            {/* Public Portfolio Route */}
            <Route path="/" element={<HomePage />} />

            {/* Guest-only Login Gateway */}
            <Route
              path="/login"
              element={
                <GuestRoute>
                  <LoginPage />
                </GuestRoute>
              }
            />

            {/* Protected Admin Control Center */}
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />

            {/* Global 404 Catch-all Route */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>

        {/* Global High-Tech Toaster */}
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: '#080e1e',
              border: '1px solid rgba(34, 211, 238, 0.3)',
              color: '#f8fafc',
              fontFamily: 'Inter, system-ui, sans-serif',
              boxShadow: '0 0 25px rgba(0, 0, 0, 0.6)',
            },
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
