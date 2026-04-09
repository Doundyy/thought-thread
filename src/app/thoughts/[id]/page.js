'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { createClient } from '@/lib/supabase';

function formatThoughtDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) +
    ' at ' +
    d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

function CopyButton({ text, label = 'Copy' }) {
  const [copied, setCopied] = useState(false);

  function handleCopy() {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  return (
    <button
      onClick={handleCopy}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: '4px',
        background: 'transparent', border: 'none', cursor: 'pointer',
        color: 'rgba(109,40,217,0.4)', fontSize: '12px',
        fontFamily: 'var(--font-inter)', padding: 0,
      }}
    >
      {copied ? 'Copied!' : label}
      {!copied && (
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="9" y="9" width="13" height="13" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      )}
    </button>
  );
}

export default function ThoughtDetailPage() {
  const supabase = createClient();
  const router = useRouter();
  const params = useParams();

  const [thought, setThought] = useState(null);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [reflection, setReflection] = useState(null);
  const [reflectionLoading, setReflectionLoading] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);

  useEffect(() => {
    async function init() {
      const { data, error } = await supabase
        .from('thoughts')
        .select('*')
        .eq('id', params.id)
        .single();

      if (!error && data) {
        setThought(data);

        // Summary
        if (data.summary) {
          setSummary(data.summary);
        } else {
          setSummaryLoading(true);
          fetch('/api/summarize-thought', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ raw_text: data.raw_text, thought_id: data.id }),
          })
            .then((r) => r.json())
            .then((res) => { if (res.summary) setSummary(res.summary); })
            .catch((err) => console.log('Summary error:', err))
            .finally(() => setSummaryLoading(false));
        }

        // Contextual reflection
        if (data.contextual_reflection) {
          setReflection(data.contextual_reflection);
        } else {
          setReflectionLoading(true);
          fetch('/api/contextual-reflection', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              thought_id: data.id,
              user_id: data.user_id,
              raw_text: data.raw_text,
              emotion_tag: data.emotion_tag,
            }),
          })
            .then((r) => r.json())
            .then((res) => { if (res.reflection) setReflection(res.reflection); })
            .catch((err) => console.log('Reflection error:', err))
            .finally(() => setReflectionLoading(false));
        }
      }
      setLoading(false);
    }
    init();
  }, [params.id]);

  return (
    <div style={{
      position: 'fixed',
      top: 0, left: 0, right: 0, bottom: 0,
      overflowY: 'auto',
      background: 'linear-gradient(160deg, #f5f3ff 0%, #ede9fe 50%, #f0ebff 100%)',
      zIndex: 50,
    }}>
      <div style={{ maxWidth: '430px', margin: '0 auto', paddingBottom: '100px' }}>

        {/* Top bar */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '52px 24px 0',
        }}>
          <button
            onClick={() => router.back()}
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#4c1d95', padding: 0 }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5M12 5l-7 7 7 7" />
            </svg>
          </button>

          <span style={{
            fontSize: '11px', fontFamily: 'var(--font-inter)',
            letterSpacing: '0.1em', textTransform: 'uppercase',
            color: 'rgba(109,40,217,0.5)', fontWeight: 600,
          }}>
            Your Thought
          </span>

          <button style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'rgba(109,40,217,0.3)', padding: 0 }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          </button>
        </div>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '80px' }}>
            <p style={{ fontFamily: 'var(--font-playfair)', fontStyle: 'italic', color: 'rgba(109,40,217,0.5)' }}>
              Loading...
            </p>
          </div>
        ) : !thought ? (
          <p style={{ color: 'rgba(109,40,217,0.4)', fontFamily: 'var(--font-inter)', padding: '24px' }}>
            Thought not found.
          </p>
        ) : (
          <>
            {/* Hero */}
            {thought.one_line_reflection && (
              <h1 style={{
                fontFamily: 'var(--font-playfair)',
                fontStyle: 'italic',
                fontSize: '34px',
                color: '#1e0a3c',
                lineHeight: '1.25',
                padding: '0 24px',
                marginTop: '28px',
                marginBottom: '20px',
              }}>
                {thought.one_line_reflection}
              </h1>
            )}

            {/* Meta row */}
            <div style={{
              display: 'flex', alignItems: 'center', gap: '10px',
              padding: '0 24px', marginBottom: '24px', flexWrap: 'wrap',
            }}>
              {thought.emotion_tag && (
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
                  {thought.emotion_tag}
                </span>
              )}
              <span style={{ fontSize: '12px', color: 'rgba(109,40,217,0.4)', fontFamily: 'var(--font-inter)' }}>
                {formatThoughtDate(thought.created_at)}
              </span>
            </div>

            {/* AI Summary section */}
            <div style={{ padding: '0 24px' }}>
              <p style={{
                fontSize: '10px', letterSpacing: '3px', textTransform: 'uppercase',
                color: 'rgba(109,40,217,0.4)', fontWeight: 600,
                fontFamily: 'var(--font-inter)', marginBottom: '12px',
              }}>
                What you said
              </p>

              {summaryLoading ? (
                <p style={{
                  fontFamily: 'var(--font-playfair)', fontStyle: 'italic',
                  fontSize: '15px', color: 'rgba(109,40,217,0.4)',
                }}>
                  Summarizing...
                </p>
              ) : (
                <p style={{
                  fontSize: '16px', color: '#2d1b69',
                  lineHeight: '1.8', fontFamily: 'var(--font-inter)',
                }}>
                  {summary || thought.raw_text}
                </p>
              )}

                {/* Collapsible raw text */}
                <div style={{ marginTop: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <button
                      onClick={() => setShowOriginal((o) => !o)}
                      style={{
                        background: 'transparent', border: 'none',
                        cursor: 'pointer', padding: 0,
                      }}
                    >
                      <span style={{
                        fontSize: '13px', color: 'rgba(109,40,217,0.5)',
                        fontFamily: 'var(--font-inter)',
                      }}>
                        {showOriginal ? 'Hide original ↑' : 'View original thought ↓'}
                      </span>
                    </button>
                    <CopyButton text={thought.raw_text} label="Copy" />
                  </div>

                  {showOriginal && (
                    <div style={{
                      background: 'rgba(109,40,217,0.04)',
                      border: '1px solid rgba(109,40,217,0.08)',
                      borderRadius: '16px',
                      padding: '16px',
                      marginTop: '8px',
                    }}>
                      <p style={{
                        color: '#4c1d95', fontSize: '15px',
                        lineHeight: '1.8', fontFamily: 'var(--font-inter)',
                      }}>
                        {thought.raw_text}
                      </p>
                    </div>
                  )}
                </div>
            </div>

            {/* Divider */}
            <div style={{ height: '1px', background: 'rgba(109,40,217,0.08)', margin: '24px 0' }} />

            {/* Pattern Recognition section */}
            <div style={{ padding: '0 24px' }}>
              <p style={{
                fontSize: '10px', letterSpacing: '3px', textTransform: 'uppercase',
                color: 'rgba(109,40,217,0.4)', fontWeight: 600,
                fontFamily: 'var(--font-inter)', marginBottom: '12px',
              }}>
                Pattern Recognition
              </p>

              {reflectionLoading ? (
                <p style={{
                  fontFamily: 'var(--font-playfair)', fontStyle: 'italic',
                  fontSize: '15px', color: 'rgba(109,40,217,0.4)',
                }}>
                  Reading your patterns...
                </p>
              ) : reflection ? (
                <>
                  <p style={{
                    fontSize: '16px', color: '#2d1b69',
                    lineHeight: '1.8', fontFamily: 'var(--font-inter)',
                  }}>
                    {reflection}
                  </p>
                  <div style={{ marginTop: '12px' }}>
                    <CopyButton text={reflection} label="Copy reflection" />
                  </div>
                </>
              ) : (
                <p style={{
                  fontFamily: 'var(--font-inter)', fontStyle: 'italic',
                  fontSize: '14px', color: 'rgba(109,40,217,0.3)',
                }}>
                  No reflection available yet.
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
