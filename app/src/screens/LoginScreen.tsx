import { useState } from "react";
import { supabase } from "../lib/supabaseClient";

export function LoginScreen() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const { error } = await supabase.auth.signInWithOtp({ email });
    if (error) {
      setError(error.message);
      return;
    }
    setSent(true);
  }

  async function handleGoogleLogin() {
    setError(null);
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google" });
    if (error) setError(error.message);
  }

  return (
    <div className="login-screen">
      <h1>自己分析アプリ</h1>
      {sent ? (
        <p>{email} 宛にログイン用リンクを送信しました。メールを確認してください。</p>
      ) : (
        <form onSubmit={handleMagicLink}>
          <label htmlFor="email">メールアドレス</label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <button type="submit" className="button-primary">
            マジックリンクを送る
          </button>
        </form>
      )}
      <button type="button" className="button-secondary" onClick={handleGoogleLogin}>
        Google でログイン
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
