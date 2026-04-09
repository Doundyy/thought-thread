'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { createClient } from '@/lib/supabase';

function formatTimeOnly(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}

function EmotionPill({ label }) {
  if (!label) return null;
  return (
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
      {label}
    </span>
  );
}

function InsightHeadline({ text }) {
  if (!text) return null;

  // Split on period + space to get sentences
  const sentences = text.split(/\.\s+/).filter(Boolean);
  if (sentences.length < 2) {
    return (
      <p style={{
        fontFamily: 'var(--font-playfair)',
        fontStyle: 'italic',
        fontSize: '28px',
        color: '#1e0a3c',
        lineHeight: '1.3',
        marginBottom: '0',
      }}>
        {text}
      </p>
    );
  }

  const first = sentences[0] + '.';
  const rest = sentences.slice(1).join('. ');

  return (
    <div>
      <p style={{
        fontFamily: 'var(--font-playfair)',
        fontStyle: 'italic',
        fontSize: '28px',
        color: '#1e0a3c',
        lineHeight: '1.3',
        marginBottom: '0',
      }}>
        {first}
      </p>
      <span style={{
        display: 'block',
        fontFamily: 'var(--font-playfair)',
        fontStyle: 'italic',
        fontSize: '22px',
        color: 'rgba(109,40,217,0.7)',
        lineHeight: '1.3',
        marginTop: '8px',
      }}>
        {rest}
      </span>
    </div>
  );
}

export default function ThreadDetailPage() {
  const supabase = createClient();
  const router = useRouter();
  const params = useParams();

  const [thread, setThread] = useState(null);
  const [thoughts, setThoughts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function init() {
      const [{ data: threadData }, { data: thoughtsData }] = await Promise.all([
        supabase.from('threads').select('*').eq('id', params.id).single(),
        supabase.from('thoughts').select('*').eq('thread_id', params.id).order('created_at', { ascending: true }),
      ]);

      if (threadData) setThread(threadData);
      if (thoughtsData) setThoughts(thoughtsData);
      setLoading(false);
    }
    init();
  }, [params.id]);

  const evidenceQuotes = Array.isArray(thread?.evidence_quotes) ? thread.evidence_quotes : [];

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
          paddingTop: '48px', paddingLeft: '24px', paddingRight: '24px',
        }}>
          <button
            onClick={() => router.back()}
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#4c1d95', fontSize: '20px', padding: 0 }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5M12 5l-7 7 7 7" />
            </svg>
          </button>

          <span style={{
            fontSize: '11px', fontFamily: 'var(--font-inter)',
            letterSpacing: '3px', textTransform: 'uppercase',
            color: 'rgba(109,40,217,0.5)', fontWeight: 600,
          }}>
            Your Thread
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
        ) : !thread ? (
          <p style={{ color: 'rgba(109,40,217,0.4)', fontFamily: 'var(--font-inter)', padding: '24px' }}>
            Thread not found.
          </p>
        ) : (
          <>
            {/* SECTION 1 — INSIGHT */}
            <div style={{ marginTop: '32px', padding: '0 24px', textAlign: 'center' }}>
              <EmotionPill label={thread.dominant_emotion} />

              <div style={{ marginTop: '16px' }}>
                {thread.insight_headline ? (
                  <InsightHeadline text={thread.insight_headline} />
                ) : (
                  <p style={{
                    fontFamily: 'var(--font-playfair)', fontStyle: 'italic',
                    fontSize: '18px', color: 'rgba(109,40,217,0.4)',
                  }}>
                    Finding your pattern...
                  </p>
                )}
              </div>
            </div>

            {/* SECTION 2 — EVIDENCE */}
            {evidenceQuotes.length > 0 && (
              <div style={{ marginTop: '32px', paddingLeft: '24px', paddingRight: '24px', marginBottom: '28px' }}>
                <p style={{
                  fontSize: '10px', letterSpacing: '2px', textTransform: 'uppercase',
                  color: 'rgba(109,40,217,0.4)', fontWeight: 600,
                  fontFamily: 'var(--font-inter)', marginBottom: '16px',
                  textAlign: 'center',
                }}>
                  Where this shows up in your entries
                </p>

                {evidenceQuotes.map((quote, i) => (
                  <div key={i} style={{
                    background: 'rgba(255,255,255,0.5)',
                    backdropFilter: 'blur(20px)',
                    WebkitBackdropFilter: 'blur(20px)',
                    border: '1px solid rgba(255,255,255,0.7)',
                    borderRadius: '16px',
                    padding: '14px 18px',
                    marginBottom: '8px',
                    marginLeft: 0,
                    marginRight: 0,
                    width: '100%',
                    boxSizing: 'border-box',
                  }}>
                    <p style={{
                      fontSize: '15px',
                      color: '#2d1b69',
                      fontFamily: 'var(--font-inter)',
                      margin: 0,
                      lineHeight: '1.6',
                      textAlign: 'left',
                    }}>
                      {quote}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* SECTION 3 — MEANING */}
            {thread.meaning && (
              <div style={{
                marginTop: '28px',
                marginLeft: '24px', marginRight: '24px',
                padding: '16px 24px 24px',
                background: 'rgba(109,40,217,0.04)',
                borderRadius: '20px',
              }}>
                <p style={{
                  fontSize: '10px', letterSpacing: '2px', textTransform: 'uppercase',
                  color: 'rgba(109,40,217,0.4)', fontWeight: 600,
                  fontFamily: 'var(--font-inter)', marginBottom: '12px',
                }}>
                  What this creates
                </p>
                <p style={{
                  color: '#2d1b69', fontSize: '16px',
                  lineHeight: '1.8', fontFamily: 'var(--font-inter)',
                  margin: 0,
                }}>
                  {thread.meaning}
                </p>
              </div>
            )}

            {/* SECTION 4 — LIFE REFLECTION */}
            {thread.life_reflection && (
              <div style={{
                marginTop: '16px',
                marginLeft: '24px', marginRight: '24px',
                padding: '16px 24px 24px',
                background: 'rgba(109,40,217,0.04)',
                borderRadius: '20px',
              }}>
                <p style={{
                  fontSize: '10px', letterSpacing: '2px', textTransform: 'uppercase',
                  color: 'rgba(109,40,217,0.4)', fontWeight: 600,
                  fontFamily: 'var(--font-inter)', marginBottom: '12px',
                }}>
                  How this shows up
                </p>
                <p style={{
                  color: '#2d1b69', fontSize: '16px',
                  lineHeight: '1.8', fontFamily: 'var(--font-inter)',
                  margin: 0,
                }}>
                  {thread.life_reflection}
                </p>
              </div>
            )}

            {/* SECTION 5 — THOUGHT TIMELINE */}
            {thoughts.length > 0 && (
              <div style={{ marginTop: '28px', padding: '0 24px' }}>
                <p style={{
                  fontSize: '10px', letterSpacing: '2px', textTransform: 'uppercase',
                  color: 'rgba(109,40,217,0.4)', fontWeight: 600,
                  fontFamily: 'var(--font-inter)', marginBottom: '12px',
                  paddingLeft: '0',
                }}>
                  Moments this pattern appeared
                </p>

                {thoughts.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => router.push('/thoughts/' + t.id)}
                    style={{
                      background: 'rgba(255,255,255,0.5)',
                      backdropFilter: 'blur(20px)',
                      WebkitBackdropFilter: 'blur(20px)',
                      border: '1px solid rgba(255,255,255,0.7)',
                      borderRadius: '20px',
                      padding: '16px 20px',
                      marginBottom: '10px',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <EmotionPill label={t.emotion_tag} />
                      <span style={{ fontSize: '12px', color: 'rgba(109,40,217,0.4)', fontFamily: 'var(--font-inter)' }}>
                        {formatTimeOnly(t.created_at)}
                      </span>
                    </div>

                    <p style={{
                      fontFamily: 'var(--font-playfair)',
                      fontStyle: 'italic',
                      fontSize: '15px',
                      color: '#2d1b69',
                      lineHeight: '1.5',
                      marginTop: '8px',
                      marginBottom: 0,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}>
                      {t.one_line_reflection || t.raw_text}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* SECTION 6 — REFLECTION PROMPT */}
            {thread.reflection_prompt && (
              <div style={{
                marginTop: '16px',
                marginLeft: '24px', marginRight: '24px',
                marginBottom: '40px',
                padding: '24px',
                background: 'rgba(109,40,217,0.06)',
                border: '1px solid rgba(109,40,217,0.1)',
                borderRadius: '20px',
                textAlign: 'center',
              }}>
                <p style={{
                  fontSize: '10px', letterSpacing: '3px', textTransform: 'uppercase',
                  color: 'rgba(109,40,217,0.4)', fontWeight: 600,
                  fontFamily: 'var(--font-inter)', marginBottom: '12px',
                }}>
                  A note for you
                </p>
                {(() => {
                  const sentences = thread.reflection_prompt
                    .split(/(?<=\.)\s+/)
                    .map((s) => s.trim())
                    .filter(Boolean)
                  const body = sentences.slice(0, -1)
                  const closing = sentences[sentences.length - 1]
                  return (
                    <>
                      {body.map((s, i) => (
                        <p key={i} style={{
                          fontSize: '15px',
                          color: '#2d1b69',
                          lineHeight: '1.8',
                          fontFamily: 'var(--font-inter)',
                          marginBottom: '12px',
                          marginTop: 0,
                          textAlign: 'left',
                        }}>
                          {s}
                        </p>
                      ))}
                      {closing && (
                        <p style={{
                          fontFamily: 'var(--font-playfair)',
                          fontStyle: 'italic',
                          fontSize: '17px',
                          color: '#6d28d9',
                          lineHeight: '1.7',
                          margin: 0,
                          textAlign: 'left',
                        }}>
                          {closing}
                        </p>
                      )}
                    </>
                  )
                })()}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
