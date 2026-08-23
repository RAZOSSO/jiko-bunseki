import { NavLink, Outlet } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";

const TABS = [
  { to: "/", label: "マップ", end: true },
  { to: "/diagnose", label: "診断" },
  { to: "/records", label: "記録" },
  { to: "/profile", label: "自分" },
];

export function Layout() {
  return (
    <div className="app-layout">
      <main className="app-content">
        <Outlet />
      </main>
      <nav className="bottom-tabs">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) => (isActive ? "bottom-tab bottom-tab-active" : "bottom-tab")}
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export function useLogout() {
  return () => supabase.auth.signOut();
}
