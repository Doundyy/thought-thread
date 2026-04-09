'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase';
import BrainVisual from '@/components/BrainVisual';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const EMOTION_EXPLANATIONS = {
  confusion: 'Your mind was working through competing ideas and decisions. Confusion often means you are at a crossroads where multiple paths feel equally valid.',
  anxiety: 'Your brain was in alert mode, scanning for potential problems. This usually shows up when something important feels uncertain or at risk.',
  longing: 'You were feeling a pull toward something or someone important to you. Longing shows up when the gap between where you are and where you want to be feels significant.',
  grief: 'You were processing a sense of loss, whether something that happened or something you feel you missed out on. This is your brain doing important emotional work.',
  hope: 'Your mind was oriented toward positive possibility. Hope activates when you can see a path forward even if you are not there yet.',
  anger: 'Something felt unfair or violated your sense of what should be. Anger is often a signal that a boundary or value is being crossed.',
  excitement: 'Your brain was energized around something meaningful. Excitement shows up when possibility feels real and close.',
  joy: 'You experienced genuine positive emotion. Your brain was in a state of reward and connection.',
  shame: 'You were experiencing a painful self-evaluation. Shame shows up when we feel we have fallen short of who we want to be.',
  numbness: 'Your mind may have been protecting you from overwhelm by dampening emotional response. Numbness is often a rest state after intense feeling.',
  pride: 'You felt good about something you did or who you are. Pride reinforces behaviors and identities that matter to you.',
  fear: 'Your brain detected a threat, real or imagined. Fear is protective but can become limiting when the threat is uncertain.',
  conflict: 'You were navigating tension between competing needs or values. Conflict surfaces when something important is being pulled in two directions.',
  sadness: 'You were sitting with something that hurt. Sadness is how the mind honors what matters to us when it feels lost or far away.',
};

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getWeekStart() {
  const today = new Date();
  const day = today.getDay();
  const monday = new Date(today);
  monday.setDate(today.getDate() - (day === 0 ? 6 : day - 1));
  monday.setHours(0, 0, 0, 0);
  return monday;
}

function getWeekRange() {
  const today = new Date();
  const day = today.getDay();
  const monday = new Date(today);
  monday.setDate(today.getDate() - (day === 0 ? 6 : day - 1));
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return `${formatDate(monday)} — ${formatDate(sunday)}`;
}

function buildArc(thoughts) {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    d.setHours(0, 0, 0, 0);
    days.push(d);
  }

  return days.map((day) => {
    const label = DAY_LABELS[day.getDay()];
    const dateStr = formatDate(day.toISOString());
    const dayThoughts = thoughts.filter((t) => {
      const td = new Date(t.created_at);
      return (
        td.getFullYear() === day.getFullYear() &&
        td.getMonth() === day.getMonth() &&
        td.getDate() === day.getDate()
      );
    });

    if (dayThoughts.length === 0) return { label, dateStr, emotion: null, count: 0 };

    const counts = {};
    for (const t of dayThoughts) {
      if (t.emotion_tag) counts[t.emotion_tag] = (counts[t.emotion_tag] ?? 0) + 1;
    }
    const dominant = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    return { label, dateStr, emotion: dominant, count: dayThoughts.length };
  });
}

function buildEmotionData(thoughts) {
  const emotionData = {};
  thoughts.forEach((t) => {
    if (t.emotion_tag) {
      const normalized = t.emotion_tag.toLowerCase();
      emotionData[normalized] = (emotionData[normalized] || 0) + 1;
    }
  });
  console.log('Brain emotion data:', emotionData);
  return emotionData;
}

function splitInsightContent(content) {
  const paragraphs = content.split(/\n\n+/).map((p) => p.trim()).filter(Boolean);
  if (paragraphs.length <= 1) return { body: content, closing: null };
  const closing = paragraphs[paragraphs.length - 1];
  const body = paragraphs.slice(0, -1).join('\n\n');
  return { body, closing };
}

export default function InsightsPage() {
  const supabase = createClient();
  const [insight, setInsight] = useState(null);
  const [arc, setArc] = useState([]);
  const [emotionData, setEmotionData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [noData, setNoData] = useState(false);
  const [nextInsightDate, setNextInsightDate] = useState(null);
  const [countdown, setCountdown] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [refreshingVideos, setRefreshingVideos] = useState(false);
  const [selectedDay, setSelectedDay] = useState(null);
  const [userId, setUserId] = useState(null);
  const [recsCacheKey, setRecsCacheKey] = useState(null);

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }

      setUserId(user.id);

      const weekStart = getWeekStart();
      const cacheKey = 'insight_' + weekStart.toDateString();
      const rKey = 'recs_' + weekStart.toDateString();
      setRecsCacheKey(rKey);

      // Load arc + emotion data in background
      supabase
        .from('thoughts')
        .select('emotion_tag, created_at')
        .eq('user_id', user.id)
        .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
        .then(({ data }) => {
          if (data) {
            setArc(buildArc(data));
            setEmotionData(buildEmotionData(data));
          }
        });

      // Load cached recommendations
      try {
        const cachedRecs = localStorage.getItem(rKey);
        if (cachedRecs) setRecommendations(JSON.parse(cachedRecs));
      } catch (_) {}

      // Check insight cache
      try {
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
          const parsed = JSON.parse(cached);
          setInsight(parsed.insight);
          if (parsed.next_insight_date) setNextInsightDate(parsed.next_insight_date);
          setLoading(false);
          fetchYouTubeVideos(user.id, rKey);
          return;
        }
      } catch (_) {}

      // No cache — call the insight API
      const insightRes = await fetch('/api/generate-insight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user.id }),
      }).then((r) => r.json()).catch(() => ({ insight: null }));

      if (!insightRes.insight) {
        setNoData(true);
      } else {
        setInsight(insightRes.insight);
        try {
          localStorage.setItem(cacheKey, JSON.stringify({
            insight: insightRes.insight,
            next_insight_date: insightRes.next_insight_date,
          }));
        } catch (_) {}
        fetchYouTubeVideos(user.id, rKey);
      }

      if (insightRes.next_insight_date) setNextInsightDate(insightRes.next_insight_date);
      setLoading(false);
    }

    init();
  }, []);

  async function fetchYouTubeVideos(uid, rKey) {
    try {
      const cachedRecs = localStorage.getItem(rKey);
      if (cachedRecs) {
        setRecommendations(JSON.parse(cachedRecs));
        return;
      }

      const { data: weekThoughts } = await supabase
        .from('thoughts')
        .select('raw_text, emotion_tag, one_line_reflection')
        .eq('user_id', uid)
        .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
        .order('created_at', { ascending: false })
        .limit(8);

      const counts = {};
      (weekThoughts || []).forEach((t) => {
        if (t.emotion_tag) counts[t.emotion_tag] = (counts[t.emotion_tag] || 0) + 1;
      });
      const topEmotions = Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([e]) => e)
        .join(', ') || 'general';

      const { data: threads } = await supabase
        .from('threads')
        .select('title')
        .eq('user_id', uid)
        .order('updated_at', { ascending: false })
        .limit(3);

      const threadTitles = (threads || []).map((t) => t.title);
      const recent_thoughts = (weekThoughts || [])
        .map((t) => t.one_line_reflection || t.raw_text)
        .filter(Boolean)
        .join(' | ');

      const res = await fetch('/api/youtube-recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dominant_emotions: topEmotions,
          thread_titles: threadTitles,
          recent_thoughts,
          user_id: uid,
        }),
      }).then((r) => r.json());

      if (res.recommendations?.length) {
        setRecommendations(res.recommendations);
        try {
          localStorage.setItem(rKey, JSON.stringify(res.recommendations));
        } catch (_) {}
      }
    } catch (err) {
      console.log('Recommendations error:', err);
    }
  }

  async function handleRefreshVideos() {
    if (!userId || !recsCacheKey || refreshingVideos) return;
    setRefreshingVideos(true);
    localStorage.removeItem(recsCacheKey);
    setRecommendations([]);
    await fetchYouTubeVideos(userId, recsCacheKey);
    setRefreshingVideos(false);
  }

  useEffect(() => {
    if (!nextInsightDate) return;

    function tick() {
      const now = new Date();
      const diff = new Date(nextInsightDate) - now;
      if (diff <= 0) {
        setCountdown('New insight available!');
      } else {
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        setCountdown(`${days}d ${hours}h ${mins}m until next insight`);
      }
    }

    tick();
    const interval = setInterval(tick, 60000);
    return () => clearInterval(interval);
  }, [nextInsightDate]);

  return (
    <div style={{
      paddingTop: '48px',
      paddingBottom: '120px',
      paddingLeft: '20px',
      paddingRight: '20px',
    }}>
      <style>{`
        @keyframes spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }
      `}</style>

      {/* Header */}
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{
          fontFamily: 'var(--font-playfair)',
          fontStyle: 'italic',
          fontSize: '36px',
          color: '#2d1b69',
          lineHeight: '1.2',
          marginBottom: '4px',
        }}>
          This Week
        </h1>
        <p style={{
          fontSize: '13px',
          color: 'rgba(109,40,217,0.5)',
          fontFamily: 'var(--font-inter)',
        }}>
          {getWeekRange()}
        </p>
      </div>

      {/* Brain visualization */}
      <div style={{ marginBottom: '32px' }}>
        <p style={{
          fontSize: '10px', letterSpacing: '3px', textTransform: 'uppercase',
          color: 'rgba(109,40,217,0.4)', fontWeight: 600,
          fontFamily: 'var(--font-inter)', marginBottom: '8px',
          textAlign: 'center',
        }}>
          Your brain this week
        </p>
        <p style={{
          fontSize: '12px',
          color: 'rgba(109,40,217,0.35)',
          fontFamily: 'var(--font-inter)',
          textAlign: 'center',
          marginBottom: '16px',
        }}>
          Tap a glowing region to learn more
        </p>
        {emotionData && <BrainVisual emotionData={emotionData} />}
      </div>

      {loading ? (
        <p style={{
          fontFamily: 'var(--font-playfair)',
          fontStyle: 'italic',
          fontSize: '20px',
          color: '#2d1b69',
          textAlign: 'center',
          marginTop: '40px',
        }}>
          Reflecting on your week...
        </p>
      ) : noData ? (
        <div style={{
          background: 'rgba(255,255,255,0.45)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid rgba(255,255,255,0.7)',
          borderRadius: '24px',
          padding: '24px',
          boxShadow: '0 4px 20px rgba(109,40,217,0.08)',
          textAlign: 'center',
        }}>
          <p style={{
            fontFamily: 'var(--font-playfair)',
            fontStyle: 'italic',
            fontSize: '16px',
            color: '#4c1d95',
            lineHeight: '1.7',
          }}>
            Keep logging thoughts — your first insight appears after a few days.
          </p>
        </div>
      ) : (
        <>
          {/* Countdown */}
          {countdown && (
            <p style={{
              fontSize: '12px',
              color: 'rgba(109,40,217,0.4)',
              fontFamily: 'var(--font-inter)',
              textAlign: 'center',
              marginBottom: '16px',
            }}>
              {countdown}
            </p>
          )}

          {/* Main insight card */}
          {insight && (() => {
            const { body, closing } = splitInsightContent(insight.content);
            return (
              <div style={{
                background: 'rgba(255,255,255,0.45)',
                backdropFilter: 'blur(20px)',
                WebkitBackdropFilter: 'blur(20px)',
                border: '1px solid rgba(255,255,255,0.7)',
                borderRadius: '24px',
                padding: '24px',
                marginBottom: '16px',
                boxShadow: '0 4px 20px rgba(109,40,217,0.08)',
              }}>
                <span style={{
                  display: 'block',
                  fontSize: '10px',
                  letterSpacing: '3px',
                  color: 'rgba(109,40,217,0.4)',
                  fontWeight: 600,
                  fontFamily: 'var(--font-inter)',
                  textTransform: 'uppercase',
                  marginBottom: '16px',
                }}>
                  Weekly Insight
                </span>

                <p style={{
                  fontSize: '16px',
                  color: '#2d1b69',
                  lineHeight: '1.8',
                  fontFamily: 'var(--font-inter)',
                  whiteSpace: 'pre-wrap',
                }}>
                  {body}
                </p>

                {closing && (
                  <p style={{
                    marginTop: '20px',
                    paddingTop: '20px',
                    borderTop: '1px solid rgba(109,40,217,0.08)',
                    color: '#6d28d9',
                    fontStyle: 'italic',
                    fontFamily: 'var(--font-playfair)',
                    fontSize: '18px',
                    lineHeight: '1.6',
                  }}>
                    {closing}
                  </p>
                )}

                <span style={{
                  display: 'block',
                  marginTop: '16px',
                  fontSize: '11px',
                  color: 'rgba(109,40,217,0.3)',
                  fontFamily: 'var(--font-inter)',
                }}>
                  Generated {formatDate(insight.created_at)}
                </span>
              </div>
            );
          })()}

          {/* YouTube recommendations */}
          {(recommendations.length > 0 || refreshingVideos) && (
            <div style={{ marginTop: '24px' }}>
              {/* Header row with refresh button */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{
                  fontSize: '10px', letterSpacing: '3px', textTransform: 'uppercase',
                  color: 'rgba(109,40,217,0.4)', fontWeight: 600,
                  fontFamily: 'var(--font-inter)',
                }}>
                  Worth Watching
                </span>
                <button
                  onClick={handleRefreshVideos}
                  disabled={refreshingVideos}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    cursor: refreshingVideos ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '12px',
                    color: 'rgba(109,40,217,0.4)',
                    fontFamily: 'var(--font-inter)',
                    padding: 0,
                  }}
                >
                  <span style={{
                    display: 'inline-block',
                    animation: refreshingVideos ? 'spin 1s linear infinite' : 'none',
                  }}>↻</span>
                  {refreshingVideos ? 'Refreshing...' : 'Refresh'}
                </button>
              </div>

              <p style={{
                fontSize: '12px',
                color: 'rgba(109,40,217,0.35)',
                fontFamily: 'var(--font-inter)',
                marginBottom: '16px',
              }}>
                Based on your patterns this week
              </p>

              {recommendations.map((video, i) => (
                <div
                  key={i}
                  onClick={() => window.open(video.url || ('https://www.youtube.com/results?search_query=' + encodeURIComponent(video.search_query)), '_blank')}
                  style={{
                    background: 'rgba(255,255,255,0.45)',
                    backdropFilter: 'blur(20px)',
                    WebkitBackdropFilter: 'blur(20px)',
                    border: '1px solid rgba(255,255,255,0.7)',
                    borderRadius: '20px',
                    padding: '16px 20px',
                    marginBottom: '12px',
                    cursor: 'pointer',
                    display: 'flex',
                    gap: '14px',
                    alignItems: 'flex-start',
                    boxShadow: '0 4px 20px rgba(109,40,217,0.08)',
                  }}
                >
                  <div style={{ flexShrink: 0 }}>
                    {video.thumbnail ? (
                      <img
                        src={video.thumbnail}
                        alt=""
                        width={80}
                        height={56}
                        style={{ borderRadius: '8px', objectFit: 'cover', display: 'block' }}
                      />
                    ) : (
                      <div style={{ marginTop: '2px' }}>
                        <svg width="28" height="20" viewBox="0 0 28 20" fill="none">
                          <rect width="28" height="20" rx="4" fill="#FF0000" />
                          <path d="M11 6L19 10L11 14V6Z" fill="white" />
                        </svg>
                      </div>
                    )}
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{
                      fontSize: '14px',
                      color: '#2d1b69',
                      fontWeight: 600,
                      fontFamily: 'var(--font-inter)',
                      margin: '0 0 4px 0',
                      lineHeight: '1.4',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}>
                      {video.title || video.search_query}
                    </p>
                    <p style={{
                      fontSize: '12px',
                      color: 'rgba(109,40,217,0.5)',
                      fontFamily: 'var(--font-inter)',
                      margin: '0 0 4px 0',
                    }}>
                      {video.channel || 'YouTube'}
                    </p>
                    {video.reason && (
                      <p style={{
                        color: 'rgba(109,40,217,0.55)',
                        fontSize: '12px',
                        lineHeight: '1.5',
                        marginTop: '4px',
                        marginBottom: 0,
                        fontStyle: 'italic',
                        fontFamily: 'var(--font-inter)',
                      }}>
                        {video.reason}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Emotional arc */}
          {arc.length > 0 && (
            <div style={{ marginTop: '24px' }}>
              <p style={{
                fontSize: '10px',
                letterSpacing: '3px',
                color: 'rgba(109,40,217,0.4)',
                fontWeight: 600,
                fontFamily: 'var(--font-inter)',
                textTransform: 'uppercase',
                marginBottom: '12px',
              }}>
                Your Emotional Arc
              </p>

              {arc.map(({ label, dateStr, emotion, count }) => (
                <div
                  key={label}
                  onClick={() => emotion && setSelectedDay({ label, dateStr, emotion, count })}
                  style={{
                    background: 'rgba(255,255,255,0.35)',
                    backdropFilter: 'blur(10px)',
                    WebkitBackdropFilter: 'blur(10px)',
                    border: '1px solid rgba(255,255,255,0.6)',
                    borderRadius: '14px',
                    padding: '12px 16px',
                    marginBottom: '8px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    cursor: emotion ? 'pointer' : 'default',
                    transition: 'background 0.15s ease',
                  }}
                  onMouseEnter={(e) => { if (emotion) e.currentTarget.style.background = 'rgba(255,255,255,0.55)'; }}
                  onMouseLeave={(e) => { if (emotion) e.currentTarget.style.background = 'rgba(255,255,255,0.35)'; }}
                >
                  <span style={{
                    color: '#4c1d95',
                    fontSize: '14px',
                    fontWeight: 500,
                    fontFamily: 'var(--font-inter)',
                  }}>
                    {label}
                  </span>
                  {emotion ? (
                    <span style={{
                      background: 'rgba(109,40,217,0.08)',
                      border: '1px solid rgba(109,40,217,0.15)',
                      color: '#6d28d9',
                      borderRadius: '20px',
                      padding: '4px 12px',
                      fontSize: '12px',
                      fontFamily: 'var(--font-inter)',
                      textTransform: 'capitalize',
                    }}>
                      {emotion}
                    </span>
                  ) : (
                    <span style={{ color: 'rgba(109,40,217,0.2)', fontFamily: 'var(--font-inter)', fontSize: '14px' }}>
                      —
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Day detail popup */}
      {selectedDay && (
        <>
          <div
            onClick={() => setSelectedDay(null)}
            style={{
              position: 'fixed', inset: 0,
              background: 'rgba(0,0,0,0.2)',
              backdropFilter: 'blur(4px)',
              WebkitBackdropFilter: 'blur(4px)',
              zIndex: 99,
            }}
          />
          <div style={{
            position: 'fixed',
            top: '50%', left: '50%',
            transform: 'translate(-50%, -50%)',
            background: 'rgba(255,255,255,0.97)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            border: '1px solid rgba(255,255,255,0.8)',
            borderRadius: '24px',
            padding: '28px',
            maxWidth: '320px',
            width: '90%',
            zIndex: 100,
            boxShadow: '0 20px 60px rgba(109,40,217,0.15)',
          }}>
            <button
              onClick={() => setSelectedDay(null)}
              style={{
                position: 'absolute', top: '16px', right: '16px',
                background: 'transparent', border: 'none',
                fontSize: '18px', color: 'rgba(109,40,217,0.4)',
                cursor: 'pointer', lineHeight: 1, padding: '4px',
              }}
            >
              ✕
            </button>

            <p style={{
              fontSize: '11px',
              color: 'rgba(109,40,217,0.4)',
              fontFamily: 'var(--font-inter)',
              letterSpacing: '1px',
              marginBottom: '12px',
              marginTop: 0,
            }}>
              {selectedDay.label} · {selectedDay.dateStr}
            </p>

            <span style={{
              display: 'inline-block',
              background: 'rgba(109,40,217,0.08)',
              border: '1px solid rgba(109,40,217,0.15)',
              color: '#6d28d9',
              borderRadius: '20px',
              padding: '4px 12px',
              fontSize: '12px',
              fontFamily: 'var(--font-inter)',
              textTransform: 'capitalize',
              marginBottom: '16px',
            }}>
              {selectedDay.emotion}
            </span>

            <p style={{
              color: '#2d1b69',
              fontSize: '15px',
              lineHeight: '1.7',
              fontFamily: 'var(--font-inter)',
              margin: '0 0 16px 0',
            }}>
              {EMOTION_EXPLANATIONS[selectedDay.emotion.toLowerCase()] ||
                'This emotion was present in your thoughts today.'}
            </p>

            <p style={{
              fontSize: '12px',
              color: 'rgba(109,40,217,0.35)',
              fontFamily: 'var(--font-inter)',
              margin: 0,
            }}>
              Based on {selectedDay.count} {selectedDay.count === 1 ? 'thought' : 'thoughts'} you logged on {selectedDay.label}.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
