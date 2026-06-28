import { useState, useEffect } from "react";
import "./App.css";
import "./admin.css";

import Sidebar       from "./components/Sidebar";
import Topbar        from "./components/Topbar";
import AlertsPage    from "./components/AlertsPage";
import DashboardPage from "./pages/DashboardPage";
import HistoryPage   from "./pages/HistoryPage";
import EnvironmentTrendChart from "./components/EnvironmentTrendchart";
import SettingsPage  from "./pages/SettingsPage";
import CartoPage     from "./pages/CartoPage";

import { AuthProvider, useAuth } from "./context/AuthContext";
import { AdminDataProvider }     from "./context/AdminDataContext";
import { ThemeProvider }         from "./context/ThemeContext";
import { PointsProvider }        from "./context/PointsContext";
import LoginPage from "./pages/LoginPage";
import AdminPage from "./pages/AdminPage";
import AIReportsPage from "./pages/AIReportsPage";

function useClock() {
  const [clock, setClock] = useState("");
  useEffect(() => {
    const fmt = () => {
      const now  = new Date();
      const date = now.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });
      const time = now.toTimeString().slice(0, 5);
      setClock(`${date} · ${time}`);
    };
    fmt();
    const iv = setInterval(fmt, 30_000);
    return () => clearInterval(iv);
  }, []);
  return clock;
}

// Vues réservées à l'administrateur connecté. À la déconnexion on quitte
// ces vues, et elles ne sont jamais rendues sans utilisateur (garde ci-dessous).
const ADMIN_ONLY = new Set(["admin", "settings", "rapport"]);

function Router({ activeNav }) {
  switch (activeNav) {
    case "dashboard": return <DashboardPage />;
    case "carto":     return <CartoPage />;
    case "alerts":    return <AlertsPage />;
    case "admin":     return <AdminPage />;
    case "history":   return <HistoryPage />;
    case "tendances": return <EnvironmentTrendChart />;
    case "rapport":   return <AIReportsPage />;
    case "settings":  return <SettingsPage />;
    default:          return <DashboardPage />;
  }
}

function InnerApp() {
  const { user, loading } = useAuth();
  const clock    = useClock();
  const [activeNav, setActiveNav] = useState("dashboard");
  const [showLogin, setShowLogin] = useState(false);

  useEffect(() => {
    if (user) {
      setActiveNav("admin");
      setShowLogin(false);
    } else {
      // Déconnexion : on quitte toute vue réservée à l'admin et on revient au
      // tableau de bord — sinon AdminPage restait affichée et modifiable.
      setActiveNav((prev) => (ADMIN_ONLY.has(prev) ? "dashboard" : prev));
    }
  }, [user]);

  const handleAdminClick = () => {
    if (user) setActiveNav("admin");
    else      setShowLogin(true);
  };

  useEffect(() => {
    const handler = (e) => {
      const to = e.detail?.to || "admin";
      if (ADMIN_ONLY.has(to) && !user) { setShowLogin(true); return; }
      setActiveNav(to);
    };
    window.addEventListener("innofaso:navigate", handler);
    return () => window.removeEventListener("innofaso:navigate", handler);
  }, [user]);

  if (loading) {
    return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', fontSize: '18px', color: '#64748b' }}>Chargement...</div>;
  }

  if (showLogin && !user) {
    return <LoginPage onBack={() => setShowLogin(false)} />;
  }

  // Garde-fou : déconnecté, aucune vue réservée à l'admin ne doit s'afficher,
  // même si activeNav y est resté coincé (ceinture + bretelles avec l'effet).
  const safeNav = (!user && ADMIN_ONLY.has(activeNav)) ? "dashboard" : activeNav;
  const isCarto = safeNav === "carto";

  return (
    <div className="app-root">
      <Sidebar
        activeNav={safeNav}
        setActiveNav={setActiveNav}
        onAdminClick={handleAdminClick}
        isAdminLoggedIn={!!user}
      />
      <div className="main-area">
        <Topbar clock={clock} activeNav={safeNav} />
        <main className="main-content">
          <div className={`scroll-area${isCarto ? " scroll-area--map" : ""}`}>
            <Router activeNav={safeNav} />
          </div>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AdminDataProvider>
          <PointsProvider>
            <InnerApp />
          </PointsProvider>
        </AdminDataProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}