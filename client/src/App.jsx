import { lazy, useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./lib/auth.jsx";
import Landing from "./pages/Landing.jsx";
import Onboarding from "./pages/Onboarding.jsx";
import Login from "./pages/Login.jsx";
import PortalLayout from "./components/PortalLayout.jsx";
import { useCountViews } from "./lib/usage.js";
import { isAdmin, portalOf } from "./lib/roles.js";
import BusyNotice from "./components/BusyNotice.jsx";
import Spinner from "./components/Spinner.jsx";
import Privacy from "./pages/Privacy.jsx";
import VerifyEmail from "./pages/VerifyEmail.jsx";
import LiveJobs from "./pages/LiveJobs.jsx";
import NotFound from "./pages/NotFound.jsx";
import { ForgotPassword, ResetPassword } from "./pages/PasswordReset.jsx";
import { EmailLinkComplete, OAuthComplete } from "./pages/AuthComplete.jsx";

// Portal pages load on demand
const Home = lazy(() => import("./pages/portal/Home.jsx"));
const SkillGap = lazy(() => import("./pages/portal/SkillGap.jsx"));
const Roadmap = lazy(() => import("./pages/portal/Roadmap.jsx"));
const Practice = lazy(() => import("./pages/portal/Practice.jsx"));
const Dsa = lazy(() => import("./pages/portal/Dsa.jsx"));
const Interview = lazy(() => import("./pages/portal/Interview.jsx"));
const Resume = lazy(() => import("./pages/portal/Resume.jsx"));
const Communication = lazy(() => import("./pages/portal/Communication.jsx"));
const Projects = lazy(() => import("./pages/portal/Projects.jsx"));
const Learn = lazy(() => import("./pages/portal/Learn.jsx"));
const Lesson = lazy(() => import("./pages/portal/learn/Lesson.jsx"));
const RecruiterDashboard = lazy(() => import("./pages/recruiter/Dashboard.jsx"));
const Pipeline = lazy(() => import("./pages/recruiter/Pipeline.jsx"));
const Analytics = lazy(() => import("./pages/recruiter/Analytics.jsx"));
const CandidateProfile = lazy(() => import("./pages/recruiter/CandidateProfile.jsx"));
const Mentoring = lazy(() => import("./pages/portal/Mentoring.jsx"));
const CollegeDashboard = lazy(() => import("./pages/college/Dashboard.jsx"));
const CollegeStudents = lazy(() => import("./pages/college/Students.jsx"));
const CollegeStudent = lazy(() => import("./pages/college/StudentDetail.jsx"));
const MentorDashboard = lazy(() => import("./pages/mentor/Dashboard.jsx"));
const MenteeDetail = lazy(() => import("./pages/mentor/MenteeDetail.jsx"));
const AdminConsole = lazy(() => import("./pages/admin/AdminConsole.jsx"));
const AdminUsage = lazy(() => import("./pages/admin/Usage.jsx"));
const AdminSources = lazy(() => import("./pages/admin/Sources.jsx"));
const Jobs = lazy(() => import("./pages/portal/Jobs.jsx"));
const Progress = lazy(() => import("./pages/portal/Progress.jsx"));
const Settings = lazy(() => import("./pages/Settings.jsx"));

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="grid h-screen place-items-center"><Spinner /></div>;
  return user ? children : <Navigate to="/login" replace />;
}

// Plain function (not a component) because <Routes> needs <Route> elements as direct children
function portalRoutes(user) {
  const portal = portalOf(user);
  if (portal === "college")
    return (
      <>
        <Route index element={<CollegeDashboard />} />
        <Route path="students" element={<CollegeStudents />} />
        <Route path="students/:id" element={<CollegeStudent />} />
      </>
    );
  if (portal === "mentor")
    return (
      <>
        <Route index element={<MentorDashboard />} />
        <Route path="mentees/:id" element={<MenteeDetail />} />
      </>
    );
  if (portal === "recruiter")
    return (
      <>
        <Route index element={<RecruiterDashboard />} />
        <Route path="pipeline" element={<Pipeline />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="candidates/:id" element={<CandidateProfile />} />
        {isAdmin(user) && <Route path="admin" element={<AdminConsole />} />}
        {isAdmin(user) && <Route path="admin/usage" element={<AdminUsage />} />}
        {isAdmin(user) && <Route path="admin/sources" element={<AdminSources />} />}
      </>
    );
  return (
    <>
      <Route index element={<Home />} />
      <Route path="skill-gap" element={<SkillGap />} />
      <Route path="roadmap" element={<Roadmap />} />
      <Route path="practice" element={<Practice />} />
      <Route path="dsa" element={<Dsa />} />
      <Route path="interview" element={<Interview />} />
      <Route path="resume" element={<Resume />} />
      <Route path="learn" element={<Learn />} />
      <Route path="learn/:stage/:topic" element={<Lesson />} />
      <Route path="projects" element={<Projects />} />
      <Route path="communication" element={<Communication />} />
      <Route path="mentoring" element={<Mentoring />} />
      <Route path="jobs" element={<Jobs />} />
      <Route path="progress" element={<Progress />} />
    </>
  );
}

export default function App() {
  const { user } = useAuth();
  // Only the signed-in app has a dark theme; pages outside it are always light
  const { pathname } = useLocation();
  useCountViews();
  useEffect(() => {
    if (!pathname.startsWith("/app")) document.documentElement.classList.remove("dark");
  }, [pathname]);
  return (
    <>
    <BusyNotice />
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/start" element={<Onboarding />} />
      <Route path="/login" element={<Login />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/live-jobs" element={<LiveJobs />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/oauth/complete" element={<OAuthComplete />} />
      <Route path="/auth/email-link" element={<EmailLinkComplete />} />
      <Route
        path="/app"
        element={
          <Protected>
            <PortalLayout />
          </Protected>
        }
      >
        {user && portalRoutes(user)}
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<NotFound inApp />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
    </>
  );
}
