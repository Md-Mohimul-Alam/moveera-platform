
'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';

export default function LoginPage() {
  const { login, user, loading } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!loading && user) {
      router.replace('/');
    }
  }, [loading, user, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      await login(email.trim(), password);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(
          err.status === 401
            ? 'Invalid email or password.'
            : err.message,
        );
      } else {
        setError('Unable to connect to the server. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading || user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f7f8fa]">
        <div className="text-center">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-[#173d35] border-t-transparent" />
          <p className="text-sm text-gray-500">Checking your session...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen bg-white">
      {/* Branding panel */}
      <section className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-[#102f29] p-12 text-white lg:flex">
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full border border-white/10" />
        <div className="absolute -bottom-40 -left-24 h-[500px] w-[500px] rounded-full border border-white/10" />
        <div className="absolute -bottom-24 -left-12 h-80 w-80 rounded-full border border-white/10" />

        <div className="relative z-10">
          <div className="text-3xl font-bold tracking-[0.22em]">
            MOVEERA
          </div>
          <p className="mt-2 text-xs tracking-[0.3em] text-white/50">
            LOGISTICS MANAGEMENT
          </p>
        </div>

        <div className="relative z-10 max-w-lg">
          <div className="mb-6 h-1 w-16 rounded bg-[#c6a66b]" />
          <h1 className="text-5xl font-semibold leading-tight tracking-tight">
            Moving business forward.
          </h1>
          <p className="mt-6 max-w-md text-base leading-8 text-white/65">
            One connected platform to manage shipments, warehouse
            operations, customers, and deliveries across your network.
          </p>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-white/40">
          <span>MOVEERA Logistics</span>
          <span>Secure Operations Portal</span>
        </div>
      </section>

      {/* Login form */}
      <section className="flex w-full items-center justify-center px-6 py-12 lg:w-1/2">
        <div className="w-full max-w-md">
          <div className="mb-12 lg:hidden">
            <h1 className="text-3xl font-bold tracking-[0.2em] text-[#173d35]">
              MOVEERA
            </h1>
            <p className="mt-2 text-xs tracking-[0.25em] text-gray-400">
              LOGISTICS MANAGEMENT
            </p>
          </div>

          <div className="mb-10">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#a68a58]">
              Welcome back
            </p>
            <h2 className="text-3xl font-semibold tracking-tight text-gray-900">
              Sign in to your account
            </h2>
            <p className="mt-3 text-sm leading-6 text-gray-500">
              Enter your credentials to access the MOVEERA operations
              dashboard.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Email address
              </label>
              <input
                id="email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="name@company.com"
                className="h-12 w-full rounded-lg border border-gray-200 bg-white px-4 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#315e50] focus:ring-2 focus:ring-[#315e50]/10"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-gray-700"
                >
                  Password
                </label>
              </div>

              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  className="h-12 w-full rounded-lg border border-gray-200 bg-white px-4 pr-20 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#315e50] focus:ring-2 focus:ring-[#315e50]/10"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#315e50] hover:text-[#173d35]"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex h-12 w-full items-center justify-center rounded-lg bg-[#173d35] px-4 text-sm font-semibold text-white transition hover:bg-[#245448] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <div className="mt-10 border-t border-gray-100 pt-6">
            <p className="text-center text-xs leading-6 text-gray-400">
              Authorized personnel only.
              <br />
              Access is monitored and protected.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}

