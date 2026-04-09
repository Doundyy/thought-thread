'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase';

const glassCard = {
  background: 'rgba(255,255,255,0.45)',
  backdropFilter: 'blur(20px)',
  WebkitBackdropFilter: 'blur(20px)',
  border: '1px solid rgba(255,255,255,0.7)',
  borderRadius: '20px',
  overflow: 'hidden',
  boxShadow: '0 4px 16px rgba(109,40,217,0.08)',
};

const sectionLabelStyle = {
  fontSize: '10px',
  letterSpacing: '3px',
  color: 'rgba(109,40,217,0.4)',
  fontWeight: 600,
  fontFamily: 'var(--font-inter)',
  textTransform: 'uppercase',
  padding: '16px 16px 8px',
  display: 'block',
};

const rowStyle = {
  padding: '14px 16px',
  borderTop: '1px solid rgba(109,40,217,0.06)',
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
};

export default function ProfilePage() {
  const supabase = createClient();
  const router = useRouter();

  const [user, setUser] = useState(null);
  const [stats, setStats] = useState({ thoughts: 0, threads: 0, days: 0 });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [profile, setProfile] = useState(null);
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState('');

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/login'); return; }
      setUser(user);

      const { data: profileData } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('user_id', user.id)
        .single();
      setProfile(profileData || null);

      const [thoughtsRes, threadsRes, firstRes] = await Promise.all([
        supabase.from('thoughts').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('threads').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('thoughts').select('created_at').eq('user_id', user.id).order('created_at', { ascending: true }).limit(1),
      ]);

      let days = 0;
      if (firstRes.data?.[0]?.created_at) {
        const first = new Date(firstRes.data[0].created_at);
        days = Math.max(1, Math.floor((Date.now() - first.getTime()) / (1000 * 60 * 60 * 24)));
      }

      setStats({
        thoughts: thoughtsRes.count ?? 0,
        threads: threadsRes.count ?? 0,
        days,
      });
    }
    init();
  }, []);

  async function saveProfileField(field, value) {
    if (!user) return;
    const update = { [field]: value, updated_at: new Date().toISOString() };
    const { data } = await supabase
      .from('user_profiles')
      .upsert({ user_id: user.id, ...update }, { onConflict: 'user_id' })
      .select()
      .single();
    if (data) setProfile((prev) => ({ ...prev, ...update }));
    setEditingField(null);
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push('/login');
  }

  async function handleDeleteAll() {
    if (!user) return;
    setDeleting(true);
    await Promise.all([
      supabase.from('thoughts').delete().eq('user_id', user.id),
      supabase.from('threads').delete().eq('user_id', user.id),
      supabase.from('insights').delete().eq('user_id', user.id),
    ]);
    await supabase.auth.signOut();
    router.push('/login');
  }

  return (
    <div style={{
      paddingTop: '48px',
      paddingBottom: '120px',
      paddingLeft: '20px',
      paddingRight: '20px',
    }}>
      {/* Header */}
      <div style={{ marginBottom: '28px' }}>
        <h1 style={{
          fontFamily: 'var(--font-playfair)',
          fontStyle: 'italic',
          fontSize: '36px',
          color: '#2d1b69',
          lineHeight: '1.2',
          marginBottom: '4px',
        }}>
          Your Mind
        </h1>
        {user && (
          <p style={{
            fontSize: '13px',
            color: 'rgba(109,40,217,0.5)',
            fontFamily: 'var(--font-inter)',
          }}>
            {user.email}
          </p>
        )}
      </div>

      {/* About You card */}
      <div style={{ ...glassCard, marginBottom: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 16px 8px' }}>
          <span style={{ ...sectionLabelStyle, padding: 0 }}>About You</span>
          {!profile && (
            <button
              onClick={() => router.push('/onboarding')}
              style={{
                background: 'transparent', border: 'none', cursor: 'pointer',
                color: '#6d28d9', fontSize: '12px', fontFamily: 'var(--font-inter)',
              }}
            >
              Complete setup →
            </button>
          )}
        </div>

        {!profile ? (
          <div style={{ padding: '12px 16px 16px' }}>
            <p style={{ fontSize: '13px', color: 'rgba(109,40,217,0.5)', fontFamily: 'var(--font-inter)', margin: 0 }}>
              Tell Thought Thread about yourself to get more personalised insights.
            </p>
          </div>
        ) : (
          <>
            {[
              { label: 'What brings you here', field: 'primary_use', value: profile.primary_use },
              { label: 'How you think', field: 'thinking_style', value: profile.thinking_style },
              { label: 'Relationship context', field: 'relationship_context', value: profile.relationship_context },
            ].filter((row) => row.value || editingField === row.field).map(({ label, field, value }) => (
              <div key={field} style={{ ...rowStyle }}>
                {editingField === field ? (
                  <div style={{ flex: 1 }}>
                    <textarea
                      autoFocus
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      style={{
                        width: '100%', background: 'rgba(109,40,217,0.04)',
                        border: '1px solid rgba(109,40,217,0.2)', borderRadius: '10px',
                        padding: '8px 10px', fontSize: '13px', color: '#2d1b69',
                        fontFamily: 'var(--font-inter)', resize: 'none', outline: 'none',
                        boxSizing: 'border-box', minHeight: '60px',
                      }}
                    />
                    <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                      <button
                        onClick={() => saveProfileField(field, editValue)}
                        style={{
                          padding: '6px 14px', borderRadius: '10px', fontSize: '12px',
                          background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
                          color: 'white', border: 'none', cursor: 'pointer',
                          fontFamily: 'var(--font-inter)',
                        }}
                      >Save</button>
                      <button
                        onClick={() => setEditingField(null)}
                        style={{
                          padding: '6px 14px', borderRadius: '10px', fontSize: '12px',
                          background: 'rgba(255,255,255,0.5)', border: '1px solid rgba(109,40,217,0.15)',
                          color: 'rgba(109,40,217,0.6)', cursor: 'pointer',
                          fontFamily: 'var(--font-inter)',
                        }}
                      >Cancel</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div style={{ flex: 1 }}>
                      <span style={{ display: 'block', fontSize: '11px', color: 'rgba(109,40,217,0.4)', fontFamily: 'var(--font-inter)', marginBottom: '2px' }}>
                        {label}
                      </span>
                      <span style={{ fontSize: '13px', color: '#4c1d95', fontFamily: 'var(--font-inter)' }}>
                        {value || '—'}
                      </span>
                    </div>
                    <button
                      onClick={() => { setEditingField(field); setEditValue(value || ''); }}
                      style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'rgba(109,40,217,0.3)', fontSize: '14px', padding: '4px' }}
                    >
                      ✏️
                    </button>
                  </>
                )}
              </div>
            ))}

            {profile.main_topics?.length > 0 && (
              <div style={{ ...rowStyle }}>
                <div style={{ flex: 1 }}>
                  <span style={{ display: 'block', fontSize: '11px', color: 'rgba(109,40,217,0.4)', fontFamily: 'var(--font-inter)', marginBottom: '6px' }}>
                    Main topics
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {profile.main_topics.map((t) => (
                      <span key={t} style={{
                        background: 'rgba(109,40,217,0.08)', border: '1px solid rgba(109,40,217,0.15)',
                        borderRadius: '20px', color: '#6d28d9', fontSize: '11px',
                        padding: '3px 10px', fontFamily: 'var(--font-inter)',
                      }}>
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Stats row */}
      <p style={{ ...sectionLabelStyle, padding: '0 0 12px 0' }}>At a glance</p>
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr 1fr',
        gap: '10px',
        marginBottom: '16px',
      }}>
        {[
          { value: stats.thoughts, label: 'Thoughts logged' },
          { value: stats.threads, label: 'Threads formed' },
          { value: stats.days, label: 'Days tracking' },
        ].map(({ value, label }) => (
          <div key={label} style={{
            background: 'rgba(255,255,255,0.45)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            border: '1px solid rgba(255,255,255,0.7)',
            borderRadius: '20px',
            padding: '16px 12px',
            textAlign: 'center',
            boxShadow: '0 4px 16px rgba(109,40,217,0.08)',
          }}>
            <span style={{
              display: 'block',
              fontSize: '28px',
              fontWeight: 700,
              color: '#6d28d9',
            }}>
              {value}
            </span>
            <span style={{
              display: 'block',
              fontSize: '11px',
              color: 'rgba(109,40,217,0.5)',
              marginTop: '4px',
              fontFamily: 'var(--font-inter)',
            }}>
              {label}
            </span>
          </div>
        ))}
      </div>

      {/* Account card */}
      <div style={{ ...glassCard, marginBottom: '12px' }}>
        <span style={sectionLabelStyle}>Account</span>

        <div style={{ ...rowStyle, borderTop: '1px solid rgba(109,40,217,0.06)' }}>
          <span style={{ fontSize: '14px', color: '#4c1d95', fontFamily: 'var(--font-inter)' }}>Email</span>
          <span style={{ fontSize: '13px', color: 'rgba(109,40,217,0.5)', fontFamily: 'var(--font-inter)' }}>
            {user?.email}
          </span>
        </div>

        <button
          onClick={handleSignOut}
          style={{
            ...rowStyle,
            width: '100%',
            background: 'transparent',
            border: 'none',
            borderTop: '1px solid rgba(109,40,217,0.06)',
            cursor: 'pointer',
          }}
        >
          <span style={{ fontSize: '14px', color: '#4c1d95', fontFamily: 'var(--font-inter)' }}>Sign out</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(109,40,217,0.3)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </div>

      {/* Your data card */}
      <div style={{ ...glassCard, marginBottom: '12px' }}>
        <span style={sectionLabelStyle}>Your Data</span>

        <div style={{ ...rowStyle }}>
          <span style={{ fontSize: '13px', color: 'rgba(109,40,217,0.5)', fontFamily: 'var(--font-inter)' }}>
            All your thoughts are private and encrypted.
          </span>
        </div>

        <button
          onClick={() => console.log('export data')}
          style={{
            ...rowStyle,
            width: '100%',
            background: 'transparent',
            border: 'none',
            borderTop: '1px solid rgba(109,40,217,0.06)',
            cursor: 'pointer',
          }}
        >
          <span style={{ fontSize: '14px', color: '#4c1d95', fontFamily: 'var(--font-inter)' }}>Export my data</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(109,40,217,0.3)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
        </button>

        {!confirmDelete ? (
          <button
            onClick={() => setConfirmDelete(true)}
            style={{
              ...rowStyle,
              width: '100%',
              background: 'transparent',
              border: 'none',
              borderTop: '1px solid rgba(109,40,217,0.06)',
              cursor: 'pointer',
            }}
          >
            <span style={{ fontSize: '14px', color: '#dc2626', fontFamily: 'var(--font-inter)' }}>Delete all my data</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeOpacity="0.7" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              <path d="M10 11v6M14 11v6" />
              <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
            </svg>
          </button>
        ) : (
          <div style={{ padding: '16px', borderTop: '1px solid rgba(109,40,217,0.06)' }}>
            <p style={{
              fontSize: '13px',
              color: '#dc2626',
              fontFamily: 'var(--font-inter)',
              marginBottom: '12px',
            }}>
              Are you sure? This cannot be undone.
            </p>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                onClick={handleDeleteAll}
                disabled={deleting}
                style={{
                  flex: 1,
                  padding: '10px',
                  borderRadius: '12px',
                  fontSize: '13px',
                  fontWeight: 500,
                  background: 'rgba(220,38,38,0.08)',
                  border: '1px solid rgba(220,38,38,0.2)',
                  color: '#dc2626',
                  fontFamily: 'var(--font-inter)',
                  cursor: 'pointer',
                  opacity: deleting ? 0.4 : 1,
                }}
              >
                {deleting ? 'Deleting...' : 'Yes, delete everything'}
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                style={{
                  flex: 1,
                  padding: '10px',
                  borderRadius: '12px',
                  fontSize: '13px',
                  fontWeight: 500,
                  background: 'rgba(255,255,255,0.5)',
                  border: '1px solid rgba(109,40,217,0.15)',
                  color: 'rgba(109,40,217,0.6)',
                  fontFamily: 'var(--font-inter)',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Version */}
      <p style={{
        textAlign: 'center',
        fontSize: '11px',
        color: 'rgba(109,40,217,0.2)',
        fontFamily: 'var(--font-inter)',
        marginTop: '8px',
      }}>
        Thought Thread v0.1
      </p>
    </div>
  );
}
