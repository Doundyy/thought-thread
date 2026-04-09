'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase';

function formatDateTime(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) +
    ' at ' +
    d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}

function EmotionPill({ label }) {
  return (
    <span style={{
      display: 'inline-block',
      background: 'rgba(109,40,217,0.1)',
      border: '1px solid rgba(109,40,217,0.2)',
      borderRadius: '20px',
      color: '#6d28d9',
      fontSize: '11px',
      padding: '3px 10px',
      fontFamily: 'var(--font-inter)',
      textTransform: 'capitalize',
    }}>
      {label}
    </span>
  );
}

function ThreadCard({ thread, onClick }) {
  return (
    <div
      onClick={onClick}
      style={{
        background: 'rgba(255,255,255,0.45)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: '1px solid rgba(255,255,255,0.7)',
        borderRadius: '24px',
        padding: '20px',
        marginBottom: '12px',
        boxShadow: '0 4px 20px rgba(109,40,217,0.08)',
        cursor: 'pointer',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <EmotionPill label={thread.dominant_emotion} />
        <span style={{ fontSize: '12px', color: 'rgba(109,40,217,0.4)', fontFamily: 'var(--font-inter)' }}>
          {formatDateTime(thread.latestTime || thread.created_at)}
        </span>
      </div>

      <p style={{
        fontFamily: 'var(--font-playfair)',
        fontStyle: 'italic',
        fontSize: '22px',
        color: '#2d1b69',
        lineHeight: '1.3',
        marginTop: '10px',
        marginBottom: '4px',
      }}>
        {thread.title}
      </p>

      {thread.latestReflection && (
        <p style={{
          fontSize: '13px',
          color: 'rgba(109,40,217,0.6)',
          fontStyle: 'italic',
          fontFamily: 'var(--font-inter)',
          marginTop: '6px',
          marginBottom: '0',
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
          lineHeight: '1.4',
        }}>
          {thread.latestReflection}
        </p>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
          stroke="rgba(109,40,217,0.3)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </div>
    </div>
  );
}

const DATE_SECTIONS = ['Today', 'Yesterday', 'This Week', 'Older'];

function groupThreadsByDate(threads) {
  const now = new Date();

  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);

  const yesterdayStart = new Date(todayStart);
  yesterdayStart.setDate(yesterdayStart.getDate() - 1);

  const yesterdayEnd = new Date(todayStart);

  const weekStart = new Date(todayStart);
  weekStart.setDate(weekStart.getDate() - 7);

  const grouped = { 'Today': [], 'Yesterday': [], 'This Week': [], 'Older': [] };

  threads.forEach((thread) => {
    const threadDate = new Date(thread.latestTime || thread.updated_at || thread.created_at);

    if (threadDate >= todayStart) {
      grouped['Today'].push(thread);
    } else if (threadDate >= yesterdayStart && threadDate < yesterdayEnd) {
      grouped['Yesterday'].push(thread);
    } else if (threadDate >= weekStart && threadDate < yesterdayStart) {
      grouped['This Week'].push(thread);
    } else {
      grouped['Older'].push(thread);
    }
  });

  return grouped;
}

export default function ThreadsPage() {
  const supabase = createClient();
  const router = useRouter();
  const [threads, setThreads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState('Today');
  const [refreshing, setRefreshing] = useState(false);
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    const groups = groupThreadsByDate(threads);
    const priority = ['Today', 'Yesterday', 'This Week', 'Older'];
    const firstAvailable = priority.find((p) => groups[p]?.length > 0);
    if (firstAvailable) setActiveSection(firstAvailable);
  }, [threads]);

  async function loadThreads(uid) {
    const { data, error } = await supabase
      .from('threads')
      .select('*')
      .eq('user_id', uid)
      .order('updated_at', { ascending: false });

    if (!error && data && data.length > 0) {
      const { data: allThoughts } = await supabase
        .from('thoughts')
        .select('id, thread_id, created_at, one_line_reflection')
        .in('thread_id', data.map((t) => t.id))
        .order('created_at', { ascending: false });

      const latestThoughtMap = {};
      const latestReflectionMap = {};
      const latestTimeMap = {};

      if (allThoughts) {
        allThoughts.forEach((thought) => {
          if (!latestThoughtMap[thought.thread_id]) {
            latestThoughtMap[thought.thread_id] = thought.id;
            latestReflectionMap[thought.thread_id] = thought.one_line_reflection;
            latestTimeMap[thought.thread_id] = thought.created_at;
          }
        });
      }

      setThreads(data.map((thread) => ({
        ...thread,
        latestThoughtId: latestThoughtMap[thread.id] || null,
        latestReflection: latestReflectionMap[thread.id] || null,
        latestTime: latestTimeMap[thread.id] || thread.created_at,
      })));
    } else if (!error) {
      setThreads([]);
    }
  }

  async function handleRefresh() {
    if (!userId || refreshing) return;
    setRefreshing(true);
    await fetch('/api/cluster-thoughts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: userId }),
    }).catch((err) => console.log('Clustering error:', err));
    await loadThreads(userId);
    setRefreshing(false);
  }

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }
      setUserId(user.id);
      await loadThreads(user.id);
      setLoading(false);
    }
    init();
  }, []);

  const grouped = groupThreadsByDate(threads);
  const activeThreads = grouped[activeSection] || [];

  return (
    <div style={{
      minHeight: '100vh',
      paddingTop: '20px',
      paddingBottom: '200px',
      paddingLeft: '20px',
      paddingRight: '20px',
    }}>
      {/* Header */}
      <div style={{ marginBottom: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <h1 style={{
            fontFamily: 'var(--font-playfair)',
            fontStyle: 'italic',
            fontSize: '2rem',
            lineHeight: '1.2',
            color: '#2d1b69',
            letterSpacing: '-0.01em',
          }}>
            Your Threads
          </h1>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            style={{
              background: 'rgba(109,40,217,0.08)',
              border: '1px solid rgba(109,40,217,0.15)',
              borderRadius: '20px',
              padding: '6px 14px',
              fontSize: '12px',
              color: '#6d28d9',
              cursor: refreshing ? 'not-allowed' : 'pointer',
              fontFamily: 'var(--font-inter)',
              opacity: refreshing ? 0.6 : 1,
              whiteSpace: 'nowrap',
              marginTop: '4px',
            }}
          >
            {refreshing ? 'Finding patterns...' : '↻ Refresh patterns'}
          </button>
        </div>
        <p style={{ marginTop: '6px', fontSize: '14px', color: 'rgba(109,40,217,0.5)', fontFamily: 'var(--font-inter)' }}>
          Patterns forming in your mind.
        </p>
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '60px' }}>
          <p style={{ fontFamily: 'var(--font-playfair)', fontStyle: 'italic', fontSize: '1rem', color: 'rgba(109,40,217,0.5)' }}>
            Finding your patterns...
          </p>
        </div>
      ) : threads.length === 0 ? (
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center',
          justifyContent: 'center', textAlign: 'center', paddingTop: '60px',
        }}>
          <span style={{ fontSize: '2rem', marginBottom: '16px' }}>✦</span>
          <p style={{
            fontFamily: 'var(--font-playfair)', fontStyle: 'italic',
            fontSize: '1.0625rem', color: 'rgba(109,40,217,0.5)', lineHeight: '1.6', marginBottom: '8px',
          }}>
            Your threads are still forming.
          </p>
          <p style={{ fontSize: '14px', color: 'rgba(109,40,217,0.35)', fontFamily: 'var(--font-inter)', lineHeight: '1.6' }}>
            Log a few more thoughts to start seeing patterns.
          </p>
        </div>
      ) : (
        <>
          {/* Tab bar */}
          <div style={{
            display: 'flex',
            flexDirection: 'row',
            gap: '8px',
            marginBottom: '16px',
            flexWrap: 'wrap',
          }}>
            {DATE_SECTIONS.map((label) => {
              const isActive = label === activeSection;
              const hasThreads = grouped[label].length > 0;
              return (
                <button
                  key={label}
                  onClick={() => setActiveSection(label)}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '20px',
                    fontSize: '13px',
                    fontWeight: 500,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    fontFamily: 'var(--font-inter)',
                    background: isActive ? 'rgba(109,40,217,0.15)' : 'rgba(255,255,255,0.3)',
                    border: isActive ? '1px solid rgba(109,40,217,0.3)' : '1px solid rgba(255,255,255,0.5)',
                    color: isActive ? '#6d28d9' : hasThreads ? 'rgba(109,40,217,0.5)' : 'rgba(109,40,217,0.25)',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Cards */}
          {activeThreads.length > 0 ? (
            [...activeThreads]
              .filter((thread) => thread.latestThoughtId)
              .sort((a, b) => new Date(b.latestTime || b.created_at) - new Date(a.latestTime || a.created_at))
              .map((thread) => (
              <ThreadCard
                key={thread.id}
                thread={thread}
                onClick={() => router.push('/threads/' + thread.id)}
              />
            ))
          ) : (
            <p style={{
              textAlign: 'center',
              color: 'rgba(109,40,217,0.35)',
              fontFamily: 'var(--font-inter)',
              fontStyle: 'italic',
              fontSize: '14px',
              paddingTop: '40px',
            }}>
              No threads from {activeSection.toLowerCase()}.
            </p>
          )}
        </>
      )}
    </div>
  );
}
