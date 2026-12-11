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
import AdminCourses from './views/AdminCourses';
import AdminContributions from './views/AdminContributions';
import AdminMail from './views/AdminMail';
import AdminSecurity from './views/AdminSecurity';
import AdminBroadcast from './views/AdminBroadcast';
import AdminSeo from './views/AdminSeo';
import AdminMentor from './views/AdminMentor';
import Welcome from './views/Welcome';
import StudyLibrary from './views/StudyLibrary';
import Contribute from './views/Contribute';
import Viewer from './views/Viewer';
import CourseCatalog from './views/CourseCatalog';
import MyCourses from './views/MyCourses';
import Classroom from './views/Classroom';
import CartCheckout from './views/CartCheckout';
import Workshops from './views/Workshops';
import AdminPortal from './views/AdminPortal';
import CartDrawer from './components/CartDrawer';
import BroadcastPopup from './components/BroadcastPopup';
import { CartProvider } from './portal/CartContext';

const LoadingSpinner = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="w-7 h-7 border-2 border-[#0F766E] dark:border-[#2DD4BF] border-t-transparent rounded-full animate-spin"></div>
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
  const isAdmin = Boolean(user?.labels?.includes('admin') || profile?.role === 'admin');
  return isAdmin ? children : <Navigate to="/" replace />;
};

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
      <Router>
        <div className="min-h-screen bg-[#F7F4EE] dark:bg-[#141415] text-[#1F1B16] dark:text-[#EDEDED] flex flex-col transition-colors duration-200">
          <BroadcastPopup />
          <Header />
          <CartDrawer />
          <main className="flex-grow">
            <Routes>
              {/* Portal home + compete */}
              <Route path="/" element={<Hub />} />
              <Route path="/compete" element={<Hub />} />
              <Route path="/compete/:id" element={<CompetitionDetails />} />
              <Route path="/courses" element={<CourseCatalog />} />
              <Route path="/workshops" element={<Workshops />} />
              <Route path="/cart" element={<CartCheckout />} />
              <Route path="/classroom" element={<ProtectedRoute><Classroom /></ProtectedRoute>} />
              <Route path="/my-courses" element={<ProtectedRoute><MyCourses /></ProtectedRoute>} />
              <Route path="/welcome" element={<ProtectedRoute><Welcome /></ProtectedRoute>} />
              <Route path="/:id" element={<CompetitionDetails />} />
              <Route path="/competition/:id" element={<CompetitionDetails />} />
              <Route path="/challenge/:id" element={<CompetitionDetails />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/leaderboard" element={<GlobalLeaderboard />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/viewer" element={<Viewer />} />
              <Route path="/contribute" element={<Contribute />} />

              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <UserDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/library"
                element={
                  <ProtectedRoute>
                    <StudyLibrary />
                  </ProtectedRoute>
                }
              />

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
              <Route
                path="/admin/courses"
                element={
                  <AdminRoute>
                    <AdminCourses />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/contributions"
                element={
                  <AdminRoute>
                    <AdminContributions />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/portal"
                element={
                  <AdminRoute>
                    <AdminPortal />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/security"
                element={
                  <AdminRoute>
                    <AdminSecurity />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/mentor"
                element={
                  <AdminRoute>
                    <AdminMentor />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/seo"
                element={
                  <AdminRoute>
                    <AdminSeo />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/broadcasts"
                element={
                  <AdminRoute>
                    <AdminBroadcast />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/mail"
                element={
                  <AdminRoute>
                    <AdminMail />
                  </AdminRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </Router>
      </CartProvider>
    </AuthProvider>
  );
}
