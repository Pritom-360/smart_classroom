import React from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Header from './components/Header';
import Footer from './components/Footer';

// Views
import Hub from './views/Hub';
import CompetitionDetails from './views/CompetitionDetails';
import Login from './views/Login';
import Register from './views/Register';
import UserDashboard from './views/UserDashboard';
import GlobalLeaderboard from './views/GlobalLeaderboard';
import AdminPanel from './views/AdminPanel';
import AdminCreateCompetition from './views/AdminCreateCompetition';
import AdminResults from './views/AdminResults';
import ResetPassword from './views/ResetPassword';

const LoadingSpinner = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="w-7 h-7 border-2 border-[#1E40AF] dark:border-[#60A5FA] border-t-transparent rounded-full animate-spin"></div>
  </div>
);

const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingSpinner />;
  return user ? children : <Navigate to="/login" replace />;
};

const AdminRoute = ({ children }) => {
  const { user, profile, loading } = useAuth();
  if (loading) return <LoadingSpinner />;
  const isDevOrAdmin = import.meta.env.DEV || (user && profile?.role === 'admin');
  return isDevOrAdmin ? children : <Navigate to="/" replace />;
};

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="min-h-screen bg-[#F7F4EE] dark:bg-[#141415] text-[#1F1B16] dark:text-[#EDEDED] flex flex-col transition-colors duration-200">
          <Header />
          <main className="flex-grow">
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<Hub />} />
              <Route path="/:id" element={<CompetitionDetails />} />
              <Route path="/competition/:id" element={<CompetitionDetails />} />
              <Route path="/challenge/:id" element={<CompetitionDetails />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/leaderboard" element={<GlobalLeaderboard />} />
              <Route path="/reset-password" element={<ResetPassword />} />

              {/* User Dashboard Route */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <UserDashboard />
                  </ProtectedRoute>
                }
              />

              {/* Admin Routes */}
              <Route
                path="/admin"
                element={
                  <AdminRoute>
                    <AdminPanel />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/create"
                element={
                  <AdminRoute>
                    <AdminCreateCompetition />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/edit/:id"
                element={
                  <AdminRoute>
                    <AdminCreateCompetition />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/results/:id"
                element={
                  <AdminRoute>
                    <AdminResults />
                  </AdminRoute>
                }
              />

              {/* Catch-all */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </Router>
    </AuthProvider>
  );
}
