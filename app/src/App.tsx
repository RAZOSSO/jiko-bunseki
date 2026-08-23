import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { useSession } from "./lib/useSession";
import { LoginScreen } from "./screens/LoginScreen";
import { MapScreen } from "./screens/MapScreen";
import { CompareScreen } from "./screens/CompareScreen";
import { DiagnoseStartScreen } from "./screens/DiagnoseStartScreen";
import { DiagnoseQuestionScreen } from "./screens/DiagnoseQuestionScreen";
import { EnergyRatingScreen } from "./screens/EnergyRatingScreen";
import { DiagnoseResultScreen } from "./screens/DiagnoseResultScreen";
import { RecordsScreen } from "./screens/RecordsScreen";
import { EpisodeFormScreen } from "./screens/EpisodeFormScreen";
import { ItemDetailScreen } from "./screens/ItemDetailScreen";
import { ReportScreen } from "./screens/ReportScreen";
import { TrendScreen } from "./screens/TrendScreen";
import { ProfileScreen } from "./screens/ProfileScreen";

// F-ACC-02: 未ログイン時は診断・保存できず、ログイン画面へ誘導する
function RequireAuth({ children }: { children: React.ReactNode }) {
  const { session, loading } = useSession();

  if (loading) return null;
  if (!session) return <Navigate to="/login" replace />;

  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginScreen />} />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="/" element={<MapScreen />} />
        <Route path="/compare" element={<CompareScreen />} />
        <Route path="/diagnose" element={<DiagnoseStartScreen />} />
        <Route path="/diagnose/:categoryId" element={<DiagnoseQuestionScreen />} />
        <Route path="/diagnose/:categoryId/energy" element={<EnergyRatingScreen />} />
        <Route path="/diagnose/:categoryId/result" element={<DiagnoseResultScreen />} />
        <Route path="/records" element={<RecordsScreen />} />
        <Route path="/records/new" element={<EpisodeFormScreen />} />
        <Route path="/records/:episodeId/edit" element={<EpisodeFormScreen />} />
        <Route path="/items/:categoryId/:itemId" element={<ItemDetailScreen />} />
        <Route path="/report" element={<ReportScreen />} />
        <Route path="/trend" element={<TrendScreen />} />
        <Route path="/profile" element={<ProfileScreen />} />
      </Route>
    </Routes>
  );
}
