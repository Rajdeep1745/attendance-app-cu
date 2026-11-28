import { useState } from "react";
import useSingleFlight from "../../hooks/useSingleFlight";
import "./Auth.css";

const LoginForm = () => {
  const [form, setForm] = useState({ email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const handleLogin = useSingleFlight(async (event) => {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL}api/auth/login`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: form.email.trim(),
            password: form.password,
          }),
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to sign in");
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      window.location.href = `/${data.user.id}`;
    } catch (error) {
      setError(error.message || "Unable to connect to the server");
    } finally {
      setLoading(false);
    }
  });
  return (
    <form
      className="premium-auth-form"
      onSubmit={handleLogin}
      aria-busy={loading}
    >
      <h2>Welcome Back</h2>
      <p>Use the account provided by your administrator.</p>
      <label
        className="tw-mb-2 tw-block tw-text-sm tw-font-semibold tw-text-slate-700"
        htmlFor="login-email"
      >
        Email address
      </label>
      <input
        id="login-email"
        className="tw-bg-white tw-text-slate-900 placeholder:tw-text-slate-400"
        placeholder="you@example.com"
        type="email"
        autoComplete="username"
        value={form.email}
        onChange={(event) => setForm({ ...form, email: event.target.value })}
        required
      />
      <label
        className="tw-mb-2 tw-block tw-text-sm tw-font-semibold tw-text-slate-700"
        htmlFor="login-password"
      >
        Password
      </label>
      <input
        id="login-password"
        className="tw-bg-white tw-text-slate-900 placeholder:tw-text-slate-400"
        placeholder="Enter your password"
        type="password"
        autoComplete="current-password"
        value={form.password}
        onChange={(event) => setForm({ ...form, password: event.target.value })}
        required
      />
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <button type="submit" className="auth-submit-btn" disabled={loading}>
        {loading ? "Signing in..." : "Login"}
      </button>
      <p className="auth-switch">
        Signup is closed. Contact your administrator for access.
      </p>
    </form>
  );
};
export default LoginForm;
