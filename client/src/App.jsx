import { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, NavLink, Navigate, useLocation } from "react-router-dom";
import { Building2, CalendarDays, LayoutDashboard, Menu, X } from "lucide-react";

import { businessAPI } from "./services/api";
import { reportError } from "./services/reportError";
import ContentDashboard from "./pages/ContentDashboard";
import ContentCalendar from "./pages/ContentCalendar";
import BusinessSetup from "./pages/BusinessSetup";

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <img
        src="/msanii-wangu-icon.png"
        alt=""
        aria-hidden="true"
        className="h-10 w-10 rounded-xl object-cover"
      />
      <span className="text-xl font-bold text-white">
        Msanii <span className="text-purple-400">Wangu</span>
      </span>
    </div>
  );
}

function NavigationLinks({ hasBusiness, onNavigate, className = "" }) {
  const linkStyle = ({ isActive }) =>
    `flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 ${
      isActive
        ? "bg-primary text-white"
        : "text-gray-400 hover:bg-white/5 hover:text-white"
    }`;

  return (
    <nav className={className} aria-label="Primary navigation">
      {hasBusiness && (
        <>
          <NavLink to="/dashboard" className={linkStyle} onClick={onNavigate}>
            <LayoutDashboard size={18} aria-hidden="true" />
            Dashboard
          </NavLink>

          <NavLink to="/calendar" className={linkStyle} onClick={onNavigate}>
            <CalendarDays size={18} aria-hidden="true" />
            Content Calendar
          </NavLink>
        </>
      )}

      <NavLink to="/setup" className={linkStyle} onClick={onNavigate}>
        <Building2 size={18} aria-hidden="true" />
        Business profile
      </NavLink>
    </nav>
  );
}

function Navigation({ hasBusiness }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;

    function closeOnEscape(event) {
      if (event.key === "Escape") setMobileMenuOpen(false);
    }

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [mobileMenuOpen]);

  return (
    <>
      <aside className="hidden flex-col gap-3 border-r border-white/10 bg-surface p-4 md:flex md:min-h-screen md:w-64">
        <div className="mb-6 px-4">
          <Brand />
        </div>
        <NavigationLinks hasBusiness={hasBusiness} className="flex flex-col gap-3" />
      </aside>

      <header className="sticky top-0 z-40 border-b border-white/10 bg-surface/95 px-4 py-3 backdrop-blur md:hidden">
        <div className="flex min-h-11 items-center justify-between gap-4">
          <Brand />
          <button
            type="button"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-primary-navigation"
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-gray-200 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
          >
            {mobileMenuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
        </div>

        <div
          id="mobile-primary-navigation"
          hidden={!mobileMenuOpen}
          className="border-t border-white/10 pb-1 pt-3"
        >
          <NavigationLinks
            hasBusiness={hasBusiness}
            onNavigate={() => setMobileMenuOpen(false)}
            className="flex flex-col gap-1"
          />
        </div>
      </header>
    </>
  );
}

function AppLayout() {
  const [business, setBusiness] = useState(null);
  const [profileStatus, setProfileStatus] = useState("loading");

  const loadBusiness = useCallback(async () => {
    setProfileStatus("loading");

    try {
      const response = await businessAPI.get();
      setBusiness(response.data.business);
      setProfileStatus("found");
    } catch (error) {
      if (error.response?.status === 404) {
        setBusiness(null);
        setProfileStatus("missing");
      } else {
        reportError(error, { action: "load-business-profile" });
        setProfileStatus("error");
      }
    }
  }, []);

  useEffect(() => {
    loadBusiness();
  }, [loadBusiness]);

  if (profileStatus === "loading") {
    return (
      <main className="grid min-h-screen place-items-center bg-background px-6 text-gray-300">
        <p>Loading your business profile...</p>
      </main>
    );
  }

  if (profileStatus === "error") {
    return (
      <main className="grid min-h-screen place-items-center bg-background px-6 text-white">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-semibold">We couldn’t load your profile</h1>
          <p className="mt-3 text-gray-400">
            Check that the API is running, then try again.
          </p>
          <button
            type="button"
            onClick={loadBusiness}
            className="mt-6 rounded-lg bg-primary px-5 py-3 font-semibold"
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  const hasBusiness = profileStatus === "found";

  return (
    <div className="min-h-screen bg-background md:flex">
      <Navigation hasBusiness={hasBusiness} />

      <div className="min-w-0 flex-1">
        <Routes>
          <Route
            path="/"
            element={<Navigate to={hasBusiness ? "/dashboard" : "/setup"} replace />}
          />
          <Route
            path="/setup"
            element={
              <BusinessSetup
                business={business}
                onSaved={(savedBusiness) => {
                  setBusiness(savedBusiness);
                  setProfileStatus("found");
                }}
              />
            }
          />
          <Route
            path="/dashboard"
            element={hasBusiness ? <ContentDashboard /> : <Navigate to="/setup" replace />}
          />
          <Route
            path="/calendar"
            element={hasBusiness ? <ContentCalendar /> : <Navigate to="/setup" replace />}
          />
          <Route
            path="*"
            element={<Navigate to={hasBusiness ? "/dashboard" : "/setup"} replace />}
          />
        </Routes>
      </div>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppLayout />
    </BrowserRouter>
  );
}

export default App;
