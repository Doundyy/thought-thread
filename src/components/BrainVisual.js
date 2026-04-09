'use client';

import { useState } from 'react';

const BrainVisual = ({ emotionData }) => {
  const [activeRegion, setActiveRegion] = useState(null);

  if (!emotionData || Object.keys(emotionData).length === 0) {
    return (
      <div style={{
        height: 260, display: 'flex',
        alignItems: 'center', justifyContent: 'center',
        color: 'rgba(109,40,217,0.3)', fontSize: '13px',
        fontStyle: 'italic', fontFamily: 'var(--font-inter)',
      }}>
        Loading your brain data...
      </div>
    );
  }

  const total = Object.values(emotionData).reduce((a, b) => a + b, 0);

  const getIntensity = (emotions) => {
    if (total === 0) return 0;
    const count = emotions.reduce((sum, e) => {
      const lowerKey = e.toLowerCase();
      const capitalKey = e.charAt(0).toUpperCase() + e.slice(1).toLowerCase();
      return sum + (emotionData[lowerKey] || 0) + (emotionData[capitalKey] || 0);
    }, 0);
    return Math.min(count / total, 1);
  };

  const regions = [
    {
      id: 'threat',
      name: 'Threat Response',
      emotions: ['anxiety', 'conflict', 'shame'],
      color: '#f97316',
      cx: 148, cy: 195, rx: 30, ry: 22,
      description: 'This region activates when you feel anxious, fearful, or angry. High activity here means your brain is in protective mode.',
      tip: 'Box breathing (4 counts in, 4 hold, 4 out, 4 hold) can calm this region quickly.',
    },
    {
      id: 'vision',
      name: 'Future Thinking',
      emotions: ['hope', 'excitement', 'pride'],
      color: '#a78bfa',
      cx: 148, cy: 82, rx: 40, ry: 28,
      description: 'Active when you feel hopeful, excited, or proud. This is your planning and possibility center.',
      tip: 'This is a healthy state. Channel it into one concrete next step today.',
    },
    {
      id: 'grief',
      name: 'Emotional Processing',
      emotions: ['grief', 'sadness'],
      color: '#60a5fa',
      cx: 78, cy: 148, rx: 28, ry: 38,
      description: 'Active during grief, sadness, or shame. This region helps you process loss and disappointment.',
      tip: 'Journaling and talking to someone you trust helps move through this.',
    },
    {
      id: 'desire',
      name: 'Longing Center',
      emotions: ['longing', 'desire'],
      color: '#f472b6',
      cx: 95, cy: 205, rx: 24, ry: 18,
      description: 'Active when you feel longing or strong desire. Your brain is reaching toward something important.',
      tip: 'Ask yourself: what is the smallest step toward what you are longing for?',
    },
    {
      id: 'clarity',
      name: 'Processing Center',
      emotions: ['confusion', 'numbness'],
      color: '#34d399',
      cx: 210, cy: 130, rx: 32, ry: 28,
      description: 'High activity here during confusion or numbness means your brain is working overtime.',
      tip: 'Simplify by making one small decision and acting on it today.',
    },
    {
      id: 'joy',
      name: 'Reward Center',
      emotions: ['joy'],
      color: '#fbbf24',
      cx: 205, cy: 195, rx: 26, ry: 22,
      description: 'Active when you feel joy or excitement. Your brain is at its most energized.',
      tip: 'Note what triggered this feeling. Do more of that.',
    },
  ];

  return (
    <div style={{ position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
      <svg viewBox="0 0 300 280" width="280" height="260">
        <defs>
          {regions.map((r) => (
            <filter key={r.id} id={`glow-${r.id}`} x="-200%" y="-200%" width="500%" height="500%">
              <feGaussianBlur stdDeviation="6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          ))}
        </defs>

        {/* LEFT HEMISPHERE */}
        <path
          d="
            M 148 38
            C 130 36, 108 40, 92 52
            C 76 64, 62 78, 54 96
            C 46 114, 44 130, 46 148
            C 48 162, 52 174, 50 188
            C 48 202, 50 216, 60 226
            C 70 236, 84 240, 100 240
            C 116 240, 130 238, 142 236
            C 145 235, 147 234, 148 233
            L 148 38 Z
          "
          fill="rgba(109,40,217,0.05)"
          stroke="rgba(109,40,217,0.3)"
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* RIGHT HEMISPHERE */}
        <path
          d="
            M 152 38
            C 170 36, 192 40, 208 52
            C 224 64, 238 78, 246 96
            C 254 114, 256 130, 254 148
            C 252 162, 248 174, 250 188
            C 252 202, 250 216, 240 226
            C 230 236, 216 240, 200 240
            C 184 240, 170 238, 158 236
            C 155 235, 153 234, 152 233
            L 152 38 Z
          "
          fill="rgba(109,40,217,0.05)"
          stroke="rgba(109,40,217,0.3)"
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* CENTER LINE (corpus callosum) */}
        <line
          x1="150" y1="42" x2="150" y2="232"
          stroke="rgba(109,40,217,0.2)"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />

        {/* BRAIN FOLD LINES - left */}
        <path d="M 80 90 Q 100 110 88 140" stroke="rgba(109,40,217,0.12)" strokeWidth="1" fill="none" />
        <path d="M 60 140 Q 85 155 75 180" stroke="rgba(109,40,217,0.12)" strokeWidth="1" fill="none" />
        <path d="M 95 195 Q 118 205 108 225" stroke="rgba(109,40,217,0.12)" strokeWidth="1" fill="none" />

        {/* BRAIN FOLD LINES - right */}
        <path d="M 220 90 Q 200 110 212 140" stroke="rgba(109,40,217,0.12)" strokeWidth="1" fill="none" />
        <path d="M 240 140 Q 215 155 225 180" stroke="rgba(109,40,217,0.12)" strokeWidth="1" fill="none" />
        <path d="M 205 195 Q 182 205 192 225" stroke="rgba(109,40,217,0.12)" strokeWidth="1" fill="none" />

        {/* GLOWING REGIONS */}
        {(() => {
          const withIntensity = regions.map((r) => ({
            ...r,
            intensity: getIntensity(r.emotions),
          }));
          const active = withIntensity.filter((r) => r.intensity > 0);
          const inactive = withIntensity.filter((r) => r.intensity === 0);

          return (
            <>
              {/* Inactive: faint outline only */}
              {inactive.map((region) => (
                <ellipse
                  key={region.id}
                  cx={region.cx} cy={region.cy}
                  rx={region.rx} ry={region.ry}
                  fill="transparent"
                  stroke="rgba(109,40,217,0.1)"
                  strokeWidth={1}
                  style={{ pointerEvents: 'none' }}
                />
              ))}

              {/* Active halos — render first so cores sit on top */}
              {active.map((region) => (
                <ellipse
                  key={`halo-${region.id}`}
                  cx={region.cx} cy={region.cy}
                  rx={region.rx * 2.5} ry={region.ry * 2.5}
                  fill={region.color}
                  fillOpacity={region.intensity * 0.4}
                  style={{ pointerEvents: 'none' }}
                />
              ))}

              {/* Active cores — bright solid on top */}
              {active.map((region) => (
                <ellipse
                  key={`core-${region.id}`}
                  cx={region.cx} cy={region.cy}
                  rx={region.rx} ry={region.ry}
                  fill={region.color}
                  fillOpacity={Math.min(0.85 + region.intensity * 0.15, 1)}
                  filter={`url(#glow-${region.id})`}
                  onClick={() => setActiveRegion(region)}
                  style={{
                    cursor: 'pointer',
                    animation: `brainPulse ${region.intensity > 0.6 ? '2s' : region.intensity > 0.3 ? '3s' : '4s'} ease-in-out infinite`,
                  }}
                />
              ))}
            </>
          );
        })()}
      </svg>

      <style>{`
        @keyframes brainPulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>

      {/* POPUP */}
      {activeRegion && (
        <>
          <div
            onClick={() => setActiveRegion(null)}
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
              onClick={() => setActiveRegion(null)}
              style={{
                position: 'absolute', top: '16px', right: '16px',
                background: 'transparent', border: 'none',
                fontSize: '18px', color: 'rgba(109,40,217,0.4)',
                cursor: 'pointer', lineHeight: 1, padding: '4px',
              }}
            >
              ✕
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
              <div style={{
                width: '12px', height: '12px', borderRadius: '50%',
                background: activeRegion.color,
                boxShadow: `0 0 8px ${activeRegion.color}`,
                flexShrink: 0,
              }} />
              <span style={{
                fontFamily: 'var(--font-playfair)',
                fontStyle: 'italic',
                fontSize: '20px',
                color: '#1e0a3c',
              }}>
                {activeRegion.name}
              </span>
            </div>

            <p style={{
              color: '#2d1b69', fontSize: '15px',
              lineHeight: '1.7', marginBottom: '16px',
              fontFamily: 'var(--font-inter)', margin: '0 0 16px 0',
            }}>
              {activeRegion.description}
            </p>

            <div style={{
              background: 'rgba(109,40,217,0.04)',
              borderRadius: '12px', padding: '14px',
            }}>
              <span style={{
                fontSize: '10px', letterSpacing: '2px', textTransform: 'uppercase',
                color: 'rgba(109,40,217,0.4)', fontWeight: 600,
                fontFamily: 'var(--font-inter)',
                display: 'block', marginBottom: '8px',
              }}>
                Try this
              </span>
              <p style={{
                color: '#4c1d95', fontSize: '14px',
                lineHeight: '1.6', margin: 0,
                fontFamily: 'var(--font-inter)',
              }}>
                {activeRegion.tip}
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default BrainVisual;
