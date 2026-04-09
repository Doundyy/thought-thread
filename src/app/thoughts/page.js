'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase';

function formatDateTime(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) +
    ' at ' +
    d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}

function ThoughtCard({ t, onClick }) {
  return (
    <div
      onClick={onClick}
      style={{
        background: 'rgba(255,255,255,0.45)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: '1px solid rgba(255,255,255,0.7)',
        borderRadius: '20px',
        padding: '18px 20px',
        marginBottom: '12px',
        cursor: 'pointer',
        boxShadow: '0 4px 16px rgba(109,40,217,0.08)',
      }}
    >
      {/* Top row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        {t.emotion_tag ? (
          <span style={{
            display: 'inline-block',
            background: 'rgba(109,40,217,0.08)',
            border: '1px solid rgba(109,40,217,0.15)',
            borderRadius: '20px',
            color: '#6d28d9',
            fontSize: '11px',
            padding: '3px 10px',
            fontFamily: 'var(--font-inter)',
            textTransform: 'capitalize',
          }}>
            {t.emotion_tag}
          </span>
        ) : (
          <span style={{
            display: 'inline-block',
            background: 'rgba(109,40,217,0.04)',
            border: '1px solid rgba(109,40,217,0.08)',
            borderRadius: '20px',
            color: 'rgba(109,40,217,0.3)',
            fontSize: '11px',
            padding: '3px 10px',
            fontFamily: 'var(--font-inter)',
          }}>
            processing…
          </span>
        )}
        <span style={{ fontSize: '12px', color: 'rgba(109,40,217,0.4)', fontFamily: 'var(--font-inter)' }}>
          {formatDateTime(t.created_at)}
        </span>
      </div>

      {/* Reflection */}
      <p style={{
        fontFamily: 'var(--font-playfair)',
        fontStyle: 'italic',
        fontSize: '16px',
        color: '#2d1b69',
        lineHeight: '1.5',
        marginTop: '10px',
        marginBottom: 0,
        display: '-webkit-box',
        WebkitLineClamp: 2,
        WebkitBoxOrient: 'vertical',
        overflow: 'hidden',
      }}>
        {t.one_line_reflection || t.raw_text}
      </p>
    </div>
  );
}

export default function ThoughtsPage() {
  const supabase = createClient();
  const router = useRouter();
  const [thoughts, setThoughts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }

      const { data, error } = await supabase
        .from('thoughts')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (!error && data) setThoughts(data);
      setLoading(false);
    }
    init();
  }, []);

  return (
    <div style={{
      paddingTop: '48px',
      paddingBottom: '140px',
      paddingLeft: '20px',
      paddingRight: '20px',
    }}>
      {/* Header */}
      <div style={{ marginBottom: '24px' }}>
        <button
          onClick={() => router.push('/')}
          style={{
            background: 'transparent', border: 'none', cursor: 'pointer',
            color: '#4c1d95', fontSize: '20px', padding: 0, marginBottom: '16px',
            display: 'flex', alignItems: 'center',
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M12 5l-7 7 7 7" />
          </svg>
        </button>

        <h1 style={{
          fontFamily: 'var(--font-playfair)',
          fontStyle: 'italic',
          fontSize: '36px',
          color: '#2d1b69',
          lineHeight: '1.2',
          marginBottom: '4px',
        }}>
          All Thoughts
        </h1>
        <p style={{ fontSize: '13px', color: 'rgba(109,40,217,0.5)', fontFamily: 'var(--font-inter)' }}>
          Everything you&apos;ve logged
        </p>
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '60px' }}>
          <p style={{ fontFamily: 'var(--font-playfair)', fontStyle: 'italic', color: 'rgba(109,40,217,0.5)' }}>
            Loading...
          </p>
        </div>
      ) : thoughts.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 24px' }}>
          <p style={{
            fontFamily: 'var(--font-playfair)', fontStyle: 'italic',
            fontSize: '18px', color: '#4c1d95', marginBottom: '8px',
          }}>
            No thoughts yet.
          </p>
          <p style={{ fontSize: '14px', color: 'rgba(109,40,217,0.4)', fontFamily: 'var(--font-inter)' }}>
            Start from the home screen.
          </p>
        </div>
      ) : (
        thoughts.map((t) => (
          <ThoughtCard
            key={t.id}
            t={t}
            onClick={() => router.push('/thoughts/' + t.id)}
          />
        ))
      )}
    </div>
  );
}
