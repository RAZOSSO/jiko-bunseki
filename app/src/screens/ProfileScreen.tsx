import { useSession } from "../lib/useSession";
import { useLogout } from "../components/Layout";

export function ProfileScreen() {
  const { session } = useSession();
  const logout = useLogout();

  return (
    <div className="profile-screen">
      <h2>自分</h2>
      <p>{session?.user.email}</p>
      <button type="button" onClick={() => logout()}>
        ログアウト
      </button>
    </div>
  );
}
