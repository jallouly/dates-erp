import { loginAction } from "./actions";

export default async function LoginPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-amber-900 via-amber-800 to-stone-900 px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-6">
          <span className="text-5xl block mb-3">🌴</span>
          <h1 className="text-2xl font-semibold text-amber-50">Date Company System</h1>
          <p className="text-sm text-amber-200/80">Worker sign in</p>
        </div>

        <form action={loginAction} className="space-y-4 bg-white rounded-2xl shadow-xl p-7">
          <div>
            <label htmlFor="username" className="block text-sm font-medium text-stone-700 mb-1">
              Username
            </label>
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              required
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-stone-700 mb-1">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
            />
          </div>

          {searchParams.error && (
            <p className="text-sm text-red-600 rounded-lg bg-red-50 border border-red-200 px-3 py-2">
              {searchParams.error === "locked"
                ? "Too many failed attempts. Try again in 15 minutes."
                : "Invalid username or password."}
            </p>
          )}

          <button
            type="submit"
            className="w-full rounded-lg bg-amber-700 text-white text-sm font-semibold py-2.5 shadow-sm hover:bg-amber-800 transition-colors"
          >
            Sign in
          </button>
        </form>
        <p className="text-center text-xs text-amber-200/60 mt-4">
          Accounts are created by the office — contact your supervisor.
        </p>
      </div>
    </div>
  );
}
