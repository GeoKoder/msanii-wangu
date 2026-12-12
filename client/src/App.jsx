import { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, NavLink, Navigate } from "react-router-dom";
import { Building2, CalendarDays, LayoutDashboard } from "lucide-react";

import { businessAPI } from "./services/api";
import ContentDashboard from "./pages/ContentDashboard";
import ContentCalendar from "./pages/ContentCalendar";
import BusinessSetup from "./pages/BusinessSetup";

function Navigation({ hasBusiness }) {
  const linkStyle = ({ isActive }) =>
    `flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium transition ${
      isActive
        ? "bg-primary text-white"
        : "text-gray-400 hover:bg-white/5 hover:text-white"
    }`;

  return (
    <aside className="flex flex-col gap-3 border-b border-white/10 bg-surface p-4 md:min-h-screen md:w-64 md:border-b-0 md:border-r">
      <div className="mb-6 flex items-center gap-3 px-4">
        <img
          src="/msanii-wangu-icon.png"
          alt=""
          aria-hidden="true"
          className="h-10 w-10 rounded-xl object-cover"
        />
        <h1 className="text-xl font-bold text-white">
          Msanii <span className="text-purple-400">Wangu</span>
        </h1>
      </div>

      {hasBusiness && (
        <>
          <NavLink to="/dashboard" className={linkStyle}>
            <LayoutDashboard size={18} />
            Dashboard
          </NavLink>

          <NavLink to="/calendar" className={linkStyle}>
            <CalendarDays size={18} />
            Content Calendar
          </NavLink>
        </>
      )}

      <NavLink to="/setup" className={linkStyle}>
        <Building2 size={18} />
        Business profile
      </NavLink>
    </aside>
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
