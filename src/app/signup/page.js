'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase';

export default function SignupPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const { data: authData, error } = await supabase.auth.signUp({ email, password });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    // Save pending onboarding answers if they came from the onboarding flow
    try {
      const pending = localStorage.getItem('pending_onboarding');
      if (pending && authData?.user) {
        const profileData = JSON.parse(pending);
        await supabase
          .from('user_profiles')
          .upsert({ user_id: authData.user.id, ...profileData }, { onConflict: 'user_id' });
        localStorage.removeItem('pending_onboarding');
      }
    } catch (_) {}

    setDone(true);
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

  if (done) {
    return (
      <div className="flex flex-col min-h-screen justify-center py-12">
        <div
          className="rounded-2xl p-8 text-center"
          style={{
            background: 'rgba(124,58,237,0.08)',
            border: '1px solid rgba(167,139,250,0.25)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
          }}
        >
          <span className="text-3xl block mb-4">✦</span>
          <h2
            style={{
              fontFamily: 'var(--font-playfair)',
              fontStyle: 'italic',
              fontSize: '1.375rem',
              color: '#f1f0ff',
              marginBottom: '0.75rem',
            }}
          >
            Check your email.
          </h2>
          <p
            className="text-sm leading-relaxed"
            style={{ color: 'rgba(196,181,253,0.5)', fontFamily: 'var(--font-inter)' }}
          >
            We sent a confirmation link to <span style={{ color: '#c4b5fd' }}>{email}</span>.
            <br />
            Click it to activate your account.
          </p>
          <Link
            href="/login"
            className="inline-block mt-6 text-sm"
            style={{ color: '#a78bfa', fontFamily: 'var(--font-inter)' }}
          >
            Back to sign in
          </Link>
        </div>
      </div>
    );
  }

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
          Start knowing yourself.
        </h1>
        <p
          className="mt-2 text-sm"
          style={{ color: 'rgba(196,181,253,0.5)', fontFamily: 'var(--font-inter)' }}
        >
          Your journal is private. Always.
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
            autoComplete="new-password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Min. 6 characters"
            style={inputStyle}
            className="placeholder:text-[#3d3566] focus:border-[#a78bfa] focus:shadow-[0_0_0_3px_rgba(124,58,237,0.1)]"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="confirm"
            className="text-xs font-medium"
            style={{ color: 'rgba(196,181,253,0.5)', fontFamily: 'var(--font-inter)', letterSpacing: '0.04em' }}
          >
            Confirm password
          </label>
          <input
            id="confirm"
            name="confirm"
            type="password"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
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
          {loading ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p
        className="mt-8 text-sm text-center"
        style={{ color: 'rgba(167,139,250,0.4)', fontFamily: 'var(--font-inter)' }}
      >
        Already have an account?{' '}
        <Link
          href="/login"
          className="transition-colors"
          style={{ color: '#a78bfa' }}
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
