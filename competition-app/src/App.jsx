import React, { Suspense, lazy } from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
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
const AdminContributions = lazy(() => import('./views/AdminContributions'));
const AdminMail = lazy(() => import('./views/AdminMail'));
const AdminSecurity = lazy(() => import('./views/AdminSecurity'));
const AdminBroadcast = lazy(() => import('./views/AdminBroadcast'));
const AdminSeo = lazy(() => import('./views/AdminSeo'));
const AdminMentor = lazy(() => import('./views/AdminMentor'));
const Welcome = lazy(() => import('./views/Welcome'));
const StudyLibrary = lazy(() => import('./views/StudyLibrary'));
const Contribute = lazy(() => import('./views/Contribute'));
const Viewer = lazy(() => import('./views/Viewer'));
const MyCourses = lazy(() => import('./views/MyCourses'));
const Classroom = lazy(() => import('./views/Classroom'));
const AdminPortal = lazy(() => import('./views/AdminPortal'));
const AdminHome = lazy(() => import('./views/AdminHome'));
const AdminUsers = lazy(() => import('./views/AdminUsers'));
const AdminResources = lazy(() => import('./views/AdminResources'));
const AdminSettings = lazy(() => import('./views/AdminSettings'));
const AdminSurveys = lazy(() => import('./views/AdminSurveys'));
const AdminCommunity = lazy(() => import('./views/AdminCommunity'));
const ProfileEdit = lazy(() => import('./views/ProfileEdit'));
const PublicProfile = lazy(() => import('./views/PublicProfile'));
const SquadRoom = lazy(() => import('./views/SquadRoom'));
const GigDetail = lazy(() => import('./views/GigDetail'));
const ProPass = lazy(() => import('./views/ProPass'));
const VerifyStudent = lazy(() => import('./views/VerifyStudent'));
const AdminPlatform = lazy(() => import('./views/AdminPlatform'));
const AdminMailOps = lazy(() => import('./views/AdminMailOps'));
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

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
      <Router>
        <div className="min-h-screen bg-[#F3F7F6] dark:bg-[#0B1614] text-[#0F1C1A] dark:text-[#EDEDED] flex flex-col transition-colors duration-200">
          <RouteTitle />
          <OnboardingGate />
          <BroadcastPopup />
          <Header />
          <CartDrawer />
          <main className="flex-grow pb-20 lg:pb-0">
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
                <Route path="contributions" element={<AdminContributions />} />
                <Route path="portal" element={<AdminPortal />} />
                <Route path="resources" element={<AdminResources />} />
                <Route path="users" element={<AdminUsers />} />
                <Route path="surveys" element={<AdminSurveys />} />
                <Route path="community" element={<AdminCommunity />} />
                <Route path="platform" element={<AdminPlatform />} />
                <Route path="security" element={<AdminSecurity />} />
                <Route path="mentor" element={<AdminMentor />} />
                <Route path="seo" element={<AdminSeo />} />
                <Route path="broadcasts" element={<AdminBroadcast />} />
                <Route path="settings" element={<AdminSettings />} />
                <Route path="mail" element={<AdminMail />} />
                <Route path="mail-ops" element={<AdminMailOps />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </Suspense>
          </main>
          <Footer />
          <BottomNav />
        </div>
      </Router>
      </CartProvider>
    </AuthProvider>
  );
}
