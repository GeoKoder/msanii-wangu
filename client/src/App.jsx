import { BrowserRouter, Routes, Route, NavLink, Navigate } from "react-router-dom";
import { LayoutDashboard, CalendarDays } from "lucide-react";

import ContentDashboard from "./pages/ContentDashboard";
import ContentCalendar from "./pages/ContentCalendar";

function Navigation() {
  const linkStyle = ({ isActive }) =>
    `flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium transition ${
      isActive
        ? "bg-primary text-white"
        : "text-gray-400 hover:bg-white/5 hover:text-white"
    }`;

  return (
    <aside className="flex flex-col gap-3 border-b border-white/10 bg-surface p-4 md:min-h-screen md:w-64 md:border-b-0 md:border-r">
      <h1 className="mb-6 px-4 text-xl font-bold text-white">
        Msanii <span className="text-purple-400">Wangu</span>
      </h1>

      <NavLink to="/dashboard" className={linkStyle}>
        <LayoutDashboard size={18} />
        Dashboard
      </NavLink>

      <NavLink to="/calendar" className={linkStyle}>
        <CalendarDays size={18} />
        Content Calendar
      </NavLink>
    </aside>
  );
}

function AppLayout() {
  return (
    <div className="min-h-screen bg-background md:flex">
      <Navigation />

      <div className="min-w-0 flex-1">
        <Routes>
          <Route path="/dashboard" element={<ContentDashboard />} />
          <Route path="/calendar" element={<ContentCalendar />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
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