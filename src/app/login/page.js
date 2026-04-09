'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    router.push('/');
    router.refresh();
  }

  const inputStyle = {
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(167,139,250,0.2)',
    borderRadius: '12px',
    padding: '12px 16px',
    color: '#f1f0ff',
    fontFamily: 'var(--font-inter)',
    fontSize: '0.9375rem',
    outline: 'none',
    width: '100%',
    transition: 'border-color 0.2s, box-shadow 0.2s',
  };

  return (
    <div className="flex flex-col min-h-screen justify-center py-12">
      <div className="mb-10">
        <h1
          style={{
            fontFamily: 'var(--font-playfair)',
            fontStyle: 'italic',
            fontSize: '2.25rem',
            lineHeight: '1.2',
            color: '#f1f0ff',
            letterSpacing: '-0.01em',
          }}
        >
          Welcome back.
        </h1>
        <p
          className="mt-2 text-sm"
          style={{ color: 'rgba(196,181,253,0.5)', fontFamily: 'var(--font-inter)' }}
        >
          Your thoughts are waiting.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="email"
            className="text-xs font-medium"
            style={{ color: 'rgba(196,181,253,0.5)', fontFamily: 'var(--font-inter)', letterSpacing: '0.04em' }}
          >
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            style={inputStyle}
            className="placeholder:text-[#3d3566] focus:border-[#a78bfa] focus:shadow-[0_0_0_3px_rgba(124,58,237,0.1)]"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="password"
            className="text-xs font-medium"
            style={{ color: 'rgba(196,181,253,0.5)', fontFamily: 'var(--font-inter)', letterSpacing: '0.04em' }}
          >
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            style={inputStyle}
            className="placeholder:text-[#3d3566] focus:border-[#a78bfa] focus:shadow-[0_0_0_3px_rgba(124,58,237,0.1)]"
          />
        </div>

        {error && (
          <p
            className="text-sm px-1"
            style={{ color: 'rgba(239,68,68,0.8)', fontFamily: 'var(--font-inter)' }}
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-2 w-full py-3 rounded-xl font-medium text-sm transition-opacity disabled:opacity-60 active:scale-[0.98]"
          style={{
            background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
            color: '#f1f0ff',
            fontFamily: 'var(--font-inter)',
            boxShadow: '0 0 20px rgba(124,58,237,0.4)',
            border: 'none',
          }}
        >
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <p
        className="mt-8 text-sm text-center"
        style={{ color: 'rgba(167,139,250,0.4)', fontFamily: 'var(--font-inter)' }}
      >
        No account yet?{' '}
        <Link
          href="/signup"
          className="transition-colors"
          style={{ color: '#a78bfa' }}
        >
          Create one
        </Link>
      </p>
    </div>
  );
}
