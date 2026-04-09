'use client';

import { useRef, useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase';

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) +
    ' · ' +
    d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

function truncate(str, max) {
  if (!str) return '';
  return str.length > max ? str.slice(0, max).trimEnd() + '…' : str;
}

function CompactThoughtCard({ t, onClick }) {
  const isProcessing = !t.breakdown;

  return (
    <div
      onClick={onClick}
      className="cursor-pointer active:scale-[0.99] transition-transform duration-150"
      style={{
        background: 'rgba(255,255,255,0.5)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: '1px solid rgba(255,255,255,0.7)',
        borderRadius: '20px',
        boxShadow: '0 4px 20px rgba(109,40,217,0.08)',
        padding: '16px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        minHeight: '140px',
      }}
    >
      <p
        style={{
          color: '#2d1b69',
          fontFamily: 'var(--font-playfair)',
          fontStyle: 'italic',
          fontSize: '15px',
          lineHeight: '1.5',
          flex: 1,
          marginBottom: '12px',
        }}
      >
        {t.one_line_reflection ? t.one_line_reflection : truncate(t.raw_text, 80)}
      </p>

      <div className="flex items-center justify-between gap-2">
        <div>
          {isProcessing ? (
            <span
              style={{
                display: 'inline-block',
                background: 'rgba(109,40,217,0.08)',
                border: '1px solid rgba(109,40,217,0.15)',
                borderRadius: '20px',
                color: 'rgba(109,40,217,0.4)',
                fontSize: '10px',
                padding: '2px 8px',
                fontFamily: 'var(--font-inter)',
                letterSpacing: '0.04em',
              }}
            >
              processing…
            </span>
          ) : (
            <span
              style={{
                display: 'inline-block',
                background: 'rgba(109,40,217,0.1)',
                border: '1px solid rgba(109,40,217,0.2)',
                borderRadius: '20px',
                color: '#6d28d9',
                fontSize: '11px',
                padding: '3px 10px',
                fontFamily: 'var(--font-inter)',
                textTransform: 'capitalize',
              }}
            >
              {t.emotion_tag}
            </span>
          )}
        </div>
        <p style={{ fontSize: '11px', color: 'rgba(109,40,217,0.5)', fontFamily: 'var(--font-inter)' }}>
          {formatDate(t.created_at)}
        </p>
      </div>
    </div>
  );
}

export default function Home() {
  const supabase = createClient();
  const router = useRouter();
  const textareaRef = useRef(null);
  const recognitionRef = useRef(null);
  const baseTextRef = useRef('');
  const liveTranscriptRef = useRef('');
  const lastFinalRef = useRef('');
  const interimRef = useRef('');

  const [user, setUser] = useState(null);
  const [thought, setThought] = useState('');
  const [thoughts, setThoughts] = useState([]);
  const [sent, setSent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isCleaningUp, setIsCleaningUp] = useState(false);
  const [recentOpen, setRecentOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const retriedIdsRef = useRef(new Set());

  const loadThoughts = useCallback(async (uid) => {
    const { data, error } = await supabase
      .from('thoughts')
      .select('*')
      .eq('user_id', uid)
      .order('created_at', { ascending: false })
      .limit(4);
    if (!error && data) {
      setThoughts(data);

      const twoMinutesAgo = Date.now() - 2 * 60 * 1000;
      for (const t of data) {
        if (
          !t.one_line_reflection &&
          new Date(t.created_at).getTime() < twoMinutesAgo &&
          !retriedIdsRef.current.has(t.id)
        ) {
          retriedIdsRef.current.add(t.id);
          fetch('/api/tag-thought', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ raw_text: t.raw_text, thought_id: t.id, user_id: uid }),
          })
            .then(() => loadThoughts(uid))
            .catch((err) => console.log('Retry tag error:', err));
        }
      }
    }
  }, [supabase]);

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setUser(user);

      // Check if onboarding is complete
      const { data: profiles } = await supabase
        .from('user_profiles')
        .select('onboarding_completed')
        .eq('user_id', user.id)
        .limit(1);

      const profile = profiles?.[0] || null;

      if (profile === null || profile.onboarding_completed === false) {
        router.push('/onboarding');
        return;
      }

      loadThoughts(user.id);
    }
    init();
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [thought]);

  function resizeTextarea() {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const newHeight = Math.min(el.scrollHeight, 160);
    el.style.height = newHeight + 'px';
  }

  function handleChange(e) {
    setThought(e.target.value);
    resizeTextarea();
  }

  function startVoiceInput() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Voice input is not supported in this browser. Try Chrome!');
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    recognition.onstart = () => {
      baseTextRef.current = thought;
      lastFinalRef.current = '';
      interimRef.current = '';
      recognitionRef.current = recognition;
      setIsRecording(true);
    };
    recognition.onresult = (event) => {
      let interim = '';
      let final = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          final += event.results[i][0].transcript;
        } else {
          interim += event.results[i][0].transcript;
        }
      }
      if (final) {
        lastFinalRef.current += ' ' + final;
        interimRef.current = '';
      } else {
        interimRef.current = interim;
      }
      setThought((baseTextRef.current + lastFinalRef.current + ' ' + interimRef.current).trim());
      setTimeout(resizeTextarea, 0);
    };
    recognition.onend = async () => {
      setIsRecording(false);
      const textToClean = (baseTextRef.current + lastFinalRef.current).trim();
      lastFinalRef.current = '';
      interimRef.current = '';
      if (!textToClean) return;

      setIsCleaningUp(true);
      setThought(textToClean + ' [cleaning...]');
      setTimeout(resizeTextarea, 0);

      try {
        const res = await fetch('/api/clean-transcript', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: textToClean }),
        });
        const data = await res.json();
        if (data.cleaned) {
          setThought(data.cleaned);
          liveTranscriptRef.current = data.cleaned;
          baseTextRef.current = data.cleaned;
        } else {
          setThought(textToClean);
        }
      } catch (err) {
        console.log('Cleanup error:', err);
        setThought(textToClean);
      } finally {
        setIsCleaningUp(false);
        setTimeout(resizeTextarea, 0);
      }
    };
    recognition.start();
  }

  async function handleSend() {
    if (!thought.trim() || !user) return;
    setSaving(true);

    const { data, error } = await supabase
      .from('thoughts')
      .insert({ user_id: user.id, raw_text: thought.trim() })
      .select()
      .single();

    if (error) {
      console.log('Error saving thought:', error);
      setSaving(false);
      return;
    }

    setThoughts((prev) => [data, ...prev.slice(0, 3)]);
    setThought('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.overflowY = 'hidden';
    }
    setSaving(false);
    setSent(true);
    setRecentOpen(true);
    setTimeout(() => setSent(false), 1500);

    fetch('/api/tag-thought', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        raw_text: data.raw_text,
        thought_id: data.id,
        user_id: user.id,
      }),
    })
      .then(() => loadThoughts(user.id))
      .catch((err) => console.log('Tagging error:', err));

    // Auto-cluster in background after saving thought
    const { count } = await supabase
      .from('thoughts')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id);

    if (count >= 2) {
      console.log('Thought saved, triggering cluster...');
      fetch('/api/cluster-thoughts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user.id }),
      }).then(() => {
        console.log('Clustering triggered');
      }).catch((err) => {
        console.log('Clustering error:', err);
      });
    }
  }

  return (
    <div style={{
      minHeight: 'calc(100vh - 80px)',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      padding: '20px 0 140px 0',
    }}>
      <div className="flex flex-col">

        {/* Header */}
        <div className="text-center" style={{ marginBottom: '24px' }}>
          <h1 style={{
            fontFamily: 'var(--font-playfair)',
            fontStyle: 'italic',
            fontSize: '2.25rem',
            lineHeight: '1.2',
            color: '#2d1b69',
            letterSpacing: '-0.01em',
          }}>
            What&apos;s on your mind?
          </h1>
          <p className="mt-2 text-sm" style={{
            color: 'rgba(109,40,217,0.6)',
            fontFamily: 'var(--font-inter)',
            letterSpacing: '0.01em',
          }}>
            Every thought becomes a pattern.
          </p>
        </div>

        {/* Input card */}
        <div style={{
          background: 'rgba(255,255,255,0.25)',
          backdropFilter: 'blur(40px)',
          WebkitBackdropFilter: 'blur(40px)',
          border: `1px solid ${focused || sent ? 'rgba(109,40,217,0.4)' : 'rgba(255,255,255,0.6)'}`,
          borderRadius: '24px',
          boxShadow: focused || sent
            ? '0 8px 32px rgba(109,40,217,0.2), inset 0 1px 0 rgba(255,255,255,0.6)'
            : '0 8px 32px rgba(109,40,217,0.15), inset 0 1px 0 rgba(255,255,255,0.6)',
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          transition: 'border-color 0.2s, box-shadow 0.2s',
        }}>
          <textarea
            id="thought-input"
            name="thought"
            ref={textareaRef}
            value={thought}
            onChange={handleChange}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Start writing..."
            rows={3}
            style={{
              width: '100%',
              background: 'transparent',
              border: 'none',
              outline: 'none',
              resize: 'none',
              overflowY: 'auto',
              scrollbarWidth: 'thin',
              color: '#2d1b69',
              fontFamily: 'var(--font-inter)',
              fontSize: '16px',
              lineHeight: '1.6',
              minHeight: '100px',
              maxHeight: '160px',
            }}
            className="placeholder:text-[#9d7de0]"
          />

          {/* Action row */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '12px' }}>
            <div className="flex items-center gap-2">
              <button
                aria-label={isRecording ? 'Stop recording' : 'Voice input'}
                onClick={() => isRecording ? recognitionRef.current?.stop() : startVoiceInput()}
                disabled={isCleaningUp}
                className={isRecording ? 'animate-pulse' : ''}
                style={{
                  width: '40px', height: '40px', borderRadius: '50%',
                  background: isRecording ? 'rgba(239,68,68,0.12)' : 'rgba(255,255,255,0.4)',
                  border: isRecording ? '1px solid rgba(239,68,68,0.4)' : '1px solid rgba(255,255,255,0.6)',
                  color: isRecording ? '#ef4444' : '#6d28d9',
                  cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: isRecording ? '0 4px 12px rgba(239,68,68,0.2)' : '0 4px 12px rgba(109,40,217,0.15)',
                  transition: 'background 0.2s, border 0.2s, color 0.2s',
                }}
              >
                {isRecording ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="#6d28d9" stroke="#6d28d9" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="4" y="4" width="16" height="16" rx="2" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="9" y="3" width="6" height="11" rx="3" />
                    <path d="M5 10a7 7 0 0 0 14 0" />
                    <line x1="12" y1="19" x2="12" y2="22" />
                    <line x1="9" y1="22" x2="15" y2="22" />
                  </svg>
                )}
              </button>
              {isRecording && (
                <span className="text-xs" style={{ color: '#ef4444', fontFamily: 'var(--font-inter)' }}>
                  Recording...
                </span>
              )}
              {isCleaningUp && (
                <span className="text-xs" style={{ color: 'rgba(109,40,217,0.5)', fontFamily: 'var(--font-inter)' }}>
                  cleaning up...
                </span>
              )}
            </div>

            <button
              aria-label="Send thought"
              onClick={handleSend}
              disabled={saving || isRecording || isCleaningUp || !thought.trim()}
              style={{
                width: '40px', height: '40px', borderRadius: '50%',
                background: sent ? 'linear-gradient(135deg, #6dbf8a, #4aa870)' : 'linear-gradient(135deg, #7c3aed, #6d28d9)',
                border: 'none', color: 'white', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: sent ? 'none' : '0 4px 20px rgba(109,40,217,0.4)',
                transition: 'background 0.3s, opacity 0.2s',
                opacity: saving || isRecording || isCleaningUp || !thought.trim() ? 0.4 : 1,
                cursor: isCleaningUp ? 'not-allowed' : 'pointer',
              }}
            >
              {sent ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="19" x2="12" y2="5" />
                  <polyline points="5 12 12 5 19 12" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Recent thoughts collapsible */}
        <div style={{ marginTop: '16px' }}>
          <button
            onClick={() => setRecentOpen((o) => !o)}
            className="w-full flex items-center justify-between transition-opacity hover:opacity-70"
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              paddingTop: '20px',
              paddingBottom: '12px',
              paddingLeft: 0,
              paddingRight: 0,
            }}
          >
            <span style={{
              color: 'rgba(109,40,217,0.5)',
              fontFamily: 'var(--font-inter)',
              fontSize: '13px',
              letterSpacing: '0.05em',
            }}>
              Recent thoughts
            </span>
            <svg
              width="16" height="16" viewBox="0 0 24 24" fill="none"
              stroke="rgba(109,40,217,0.4)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
              style={{
                transform: recentOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                transition: 'transform 0.25s ease',
              }}
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          <div style={{
            overflow: 'hidden',
            maxHeight: recentOpen ? '1000px' : '0px',
            transition: 'max-height 0.35s ease',
          }}>
            {thoughts.length === 0 ? (
              <div
                className="flex flex-col items-center justify-center text-center py-10"
                style={{
                  background: 'rgba(255,255,255,0.15)',
                  backdropFilter: 'blur(20px)',
                  border: '1px solid rgba(255,255,255,0.3)',
                  borderRadius: '16px',
                }}
              >
                <span className="text-2xl mb-2">✦</span>
                <p className="text-sm" style={{ color: 'rgba(109,40,217,0.5)', fontFamily: 'var(--font-inter)', lineHeight: '1.6' }}>
                  Begin whenever you&apos;re ready.
                </p>
              </div>
            ) : (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  {thoughts.map((t) => (
                    <CompactThoughtCard
                      key={t.id}
                      t={t}
                      onClick={() => router.push(`/thoughts/${t.id}`)}
                    />
                  ))}
                </div>
                <button
                  onClick={() => router.push('/thoughts')}
                  className="transition-opacity hover:opacity-70"
                  style={{
                    display: 'block',
                    textAlign: 'right',
                    marginTop: '12px',
                    color: '#6d28d9',
                    fontFamily: 'var(--font-inter)',
                    fontSize: '13px',
                    fontWeight: 500,
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    width: '100%',
                  }}
                >
                  See all thoughts →
                </button>
              </>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
