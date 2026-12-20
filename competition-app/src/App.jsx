import React, { Suspense, lazy } from 'react';
import { HashRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Header from './components/Header';
import Footer from './components/Footer';

import Hub from './views/Hub';
import CompetitionDetails from './views/CompetitionDetails';
import Login from './views/Login';
import Register from './views/Register';
import CourseCatalog from './views/CourseCatalog';
import CartCheckout from './views/CartCheckout';
import Workshops from './views/Workshops';
import League from './views/League';
import Gigs from './views/Gigs';
import BottomNav from './components/BottomNav';
import OnboardingGate from './components/OnboardingGate';
import RouteTitle from './components/RouteTitle';
import CartDrawer from './components/CartDrawer';
import BroadcastPopup from './components/BroadcastPopup';
import { CartProvider } from './portal/CartContext';

const UserDashboard = lazy(() => import('./views/UserDashboard'));
const AdminPanel = lazy(() => import('./views/AdminPanel'));
const AdminCreateCompetition = lazy(() => import('./views/AdminCreateCompetition'));
const AdminResults = lazy(() => import('./views/AdminResults'));
const ResetPassword = lazy(() => import('./views/ResetPassword'));
const AdminCourses = lazy(() => import('./views/AdminCourses'));
const Welcome = lazy(() => import('./views/Welcome'));
const StudyLibrary = lazy(() => import('./views/StudyLibrary'));
const Contribute = lazy(() => import('./views/Contribute'));
const Viewer = lazy(() => import('./views/Viewer'));
const MyCourses = lazy(() => import('./views/MyCourses'));
const Classroom = lazy(() => import('./views/Classroom'));
const AdminPortal = lazy(() => import('./views/AdminPortal'));
const AdminHome = lazy(() => import('./views/AdminHome'));
const AdminUsers = lazy(() => import('./views/AdminUsers'));
const AdminSettings = lazy(() => import('./views/AdminSettings'));
const AdminCommunity = lazy(() => import('./views/AdminCommunity'));
const ProfileEdit = lazy(() => import('./views/ProfileEdit'));
const PublicProfile = lazy(() => import('./views/PublicProfile'));
const SquadRoom = lazy(() => import('./views/SquadRoom'));
const GigDetail = lazy(() => import('./views/GigDetail'));
const ProPass = lazy(() => import('./views/ProPass'));
const VerifyStudent = lazy(() => import('./views/VerifyStudent'));
const AdminRevenue = lazy(() => import('./views/AdminRevenue'));
const AdminComms = lazy(() => import('./views/AdminComms'));
const AdminOps = lazy(() => import('./views/AdminOps'));
const AdminLayout = lazy(() => import('./components/AdminLayout'));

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
  const { user, loading } = useAuth();
  if (loading) return <LoadingSpinner />;
  const isAdmin = Boolean(user?.labels?.includes('admin'));
  return isAdmin ? children : <Navigate to="/" replace />;
};

function AppShell() {
  const location = useLocation();
  const admin = location.pathname.startsWith('/admin');
  const viewer = location.pathname.startsWith('/viewer');
  return (
        <div className="min-h-screen bg-[#F3F7F6] dark:bg-[#0B1614] text-[#0F1C1A] dark:text-[#EDEDED] flex flex-col transition-colors duration-200">
          <RouteTitle />
          {!admin && !viewer && <OnboardingGate />}
          {!admin && !viewer && <BroadcastPopup />}
          <Header />
          {!admin && !viewer && <CartDrawer />}
          <main className={admin || viewer ? 'flex-grow' : 'flex-grow pb-20 min-[961px]:pb-0'}>
            <Suspense fallback={<LoadingSpinner />}>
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
              <Route path="/league" element={<League />} />
              <Route path="/gigs" element={<Gigs />} />
              <Route path="/gigs/:id" element={<GigDetail />} />
              <Route path="/microjobs" element={<Gigs />} />
              <Route path="/microjobs/:id" element={<GigDetail />} />
              <Route path="/pro" element={<ProPass />} />
              <Route path="/verify" element={<ProtectedRoute><VerifyStudent /></ProtectedRoute>} />
              <Route path="/league/squad/:id" element={<ProtectedRoute><SquadRoom /></ProtectedRoute>} />
              <Route path="/profile/edit" element={<ProtectedRoute><ProfileEdit /></ProtectedRoute>} />
              <Route path="/u/:userId" element={<PublicProfile />} />
              <Route path="/leaderboard" element={<Navigate to="/league?tab=rankings" replace />} />
              <Route path="/:id" element={<CompetitionDetails />} />
              <Route path="/competition/:id" element={<CompetitionDetails />} />
              <Route path="/challenge/:id" element={<CompetitionDetails />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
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
                    <AdminLayout />
                  </AdminRoute>
                }
              >
                <Route index element={<AdminHome />} />
                <Route path="competitions" element={<AdminPanel />} />
                <Route path="create" element={<AdminCreateCompetition />} />
                <Route path="edit/:id" element={<AdminCreateCompetition />} />
                <Route path="results/:id" element={<AdminResults />} />
                <Route path="courses" element={<AdminCourses />} />
                <Route path="courses/all" element={<AdminCourses />} />
                <Route path="courses/s/:subject" element={<AdminCourses />} />
                <Route path="courses/s/:subject/:courseId" element={<AdminCourses />} />
                <Route path="contributions" element={<Navigate to="/admin/community?tab=proposals" replace />} />
                <Route path="portal" element={<AdminPortal />} />
                <Route path="portal/:courseCode" element={<AdminPortal />} />
                <Route path="resources" element={<Navigate to="/admin/community?tab=tools" replace />} />
                <Route path="users" element={<AdminUsers />} />
                <Route path="surveys" element={<Navigate to="/admin/users?tab=surveys" replace />} />
                <Route path="community" element={<AdminCommunity />} />
                <Route path="platform" element={<Navigate to="/admin/revenue" replace />} />
                <Route path="revenue" element={<AdminRevenue />} />
                <Route path="gigs" element={<Navigate to="/admin/revenue?tab=gigs" replace />} />
                <Route path="comms" element={<AdminComms />} />
                <Route path="ops" element={<AdminOps />} />
                <Route path="security" element={<Navigate to="/admin/ops?tab=security" replace />} />
                <Route path="mentor" element={<Navigate to="/admin/ops?tab=ai" replace />} />
                <Route path="seo" element={<Navigate to="/admin/ops?tab=seo" replace />} />
                <Route path="broadcasts" element={<Navigate to="/admin/comms?tab=broadcasts" replace />} />
                <Route path="settings" element={<AdminSettings />} />
                <Route path="mail" element={<Navigate to="/admin/comms?tab=digest" replace />} />
                <Route path="mail-ops" element={<Navigate to="/admin/comms" replace />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </Suspense>
          </main>
          {!admin && !viewer && <Footer />}
          {!admin && !viewer && <BottomNav />}
        </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
      <Router>
        <AppShell />
      </Router>
      </CartProvider>
    </AuthProvider>
  );
}
