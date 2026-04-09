'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase';

const PRIMARY_USE_OPTIONS = [
  'I have too many thoughts and need to make sense of them',
  'I want to understand my emotional patterns',
  'I\'m working through a specific situation',
  'I have ideas I want to connect and develop',
  'I want to track my mental and emotional health',
];

const MAIN_TOPICS_OPTIONS = [
  'My feelings and relationships',
  'My goals and ambitions',
  'Business or creative ideas',
  'A specific person in my life',
  'My identity and who I want to be',
  'Money and financial decisions',
  'A mix of everything',
];

const THINKING_STYLE_OPTIONS = [
  'I process by talking or venting first, then reflect',
  'My thoughts come in fragments and half-formed ideas',
  'I overthink and want help breaking patterns',
  'I think in big visions but struggle with the details',
  'I already journal but want deeper insights',
];

const pillBase = {
  borderRadius: '20px',
  padding: '10px 16px',
  fontSize: '14px',
  fontFamily: 'var(--font-inter)',
  cursor: 'pointer',
  border: 'none',
  textAlign: 'left',
  marginBottom: '8px',
  width: '100%',
  lineHeight: '1.4',
  transition: 'all 0.15s ease',
};

const pillActive = {
  ...pillBase,
  background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
  color: 'white',
};

const pillInactive = {
  ...pillBase,
  background: 'rgba(255,255,255,0.4)',
  border: '1px solid rgba(255,255,255,0.7)',
  color: '#4c1d95',
};

const inputStyle = {
  width: '100%',
  background: 'rgba(255,255,255,0.4)',
  border: '1px solid rgba(255,255,255,0.7)',
  borderRadius: '14px',
  padding: '12px 16px',
  fontSize: '15px',
  color: '#2d1b69',
  fontFamily: 'var(--font-inter)',
  outline: 'none',
  boxSizing: 'border-box',
};

const textareaStyle = {
  ...inputStyle,
  resize: 'none',
  minHeight: '80px',
  lineHeight: '1.6',
};

export default function OnboardingPage() {
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    async function checkOnboarding() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from('user_profiles')
        .select('onboarding_completed')
        .eq('user_id', user.id)
        .limit(1);
      if (data?.[0]?.onboarding_completed === true) {
        router.push('/');
      }
    }
    checkOnboarding();
  }, []);

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isCleaningUp, setIsCleaningUp] = useState(false);
  const [recognitionRef, setRecognitionRef] = useState(null);
  const [answers, setAnswers] = useState({
    primary_use: '',
    primary_use_custom: '',
    main_topics: [],
    main_topics_custom: '',
    thinking_style: '',
    relationship_context: '',
    relationship_custom: '',
    display_name: '',
  });

  const baseTextRef = useRef('');
  const lastFinalRef = useRef('');
  const interimRef = useRef('');

  function setAnswer(key, value) {
    setAnswers((prev) => ({ ...prev, [key]: value }));
  }

  function toggleTopic(topic) {
    setAnswers((prev) => {
      const already = prev.main_topics.includes(topic);
      return {
        ...prev,
        main_topics: already
          ? prev.main_topics.filter((t) => t !== topic)
          : [...prev.main_topics, topic],
      };
    });
  }

  function startVoiceInput(currentValue, onUpdate) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Voice input is not supported in this browser. Try Chrome!');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    baseTextRef.current = currentValue;
    lastFinalRef.current = '';
    interimRef.current = '';

    recognition.onstart = () => {
      setRecognitionRef(recognition);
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
      onUpdate((baseTextRef.current + lastFinalRef.current + ' ' + interimRef.current).trim());
    };

    recognition.onend = async () => {
      setIsRecording(false);
      setRecognitionRef(null);
      const textToClean = (baseTextRef.current + lastFinalRef.current).trim();
      lastFinalRef.current = '';
      interimRef.current = '';
      if (!textToClean) return;

      setIsCleaningUp(true);
      onUpdate(textToClean + ' [cleaning...]');

      try {
        const res = await fetch('/api/clean-transcript', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: textToClean }),
        });
        const data = await res.json();
        onUpdate(data.cleaned || textToClean);
      } catch {
        onUpdate(textToClean);
      } finally {
        setIsCleaningUp(false);
      }
    };

    recognition.start();
  }

  function MicButton({ value, onUpdate }) {
    return (
      <button
        onClick={() => isRecording ? recognitionRef?.stop() : startVoiceInput(value, onUpdate)}
        disabled={isCleaningUp}
        style={{
          width: '36px', height: '36px', borderRadius: '50%', flexShrink: 0,
          background: isRecording ? 'rgba(239,68,68,0.12)' : 'rgba(255,255,255,0.4)',
          border: isRecording ? '1px solid rgba(239,68,68,0.4)' : '1px solid rgba(255,255,255,0.6)',
          color: isRecording ? '#ef4444' : '#6d28d9',
          cursor: isCleaningUp ? 'not-allowed' : 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          animation: isRecording ? 'pulse 1s infinite' : 'none',
          transition: 'all 0.2s',
        }}
      >
        {isRecording ? (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="#6d28d9">
            <rect x="4" y="4" width="16" height="16" rx="2" />
          </svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 10a7 7 0 0 0 14 0" />
            <line x1="12" y1="19" x2="12" y2="22" />
            <line x1="9" y1="22" x2="15" y2="22" />
          </svg>
        )}
      </button>
    );
  }

  async function handleComplete() {
    setSaving(true);
    const profileData = {
      display_name: answers.display_name || null,
      primary_use: answers.primary_use || answers.primary_use_custom || null,
      primary_use_custom: answers.primary_use_custom || null,
      main_topics: answers.main_topics.length > 0 ? answers.main_topics : null,
      main_topics_custom: answers.main_topics_custom || null,
      thinking_style: answers.thinking_style || null,
      relationship_context: answers.relationship_context || answers.relationship_custom || null,
      relationship_custom: answers.relationship_custom || null,
      onboarding_completed: true,
    };

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { error } = await supabase
          .from('user_profiles')
          .upsert({ user_id: user.id, ...profileData }, { onConflict: 'user_id' });
        if (!error) {
          router.push('/');
        } else {
          console.log('Onboarding save error:', error);
        }
      } else {
        localStorage.setItem('pending_onboarding', JSON.stringify(profileData));
        router.push('/signup');
      }
    } catch (err) {
      console.log('Onboarding save error:', err);
    }
  }

  // Progress dots
  function ProgressDots() {
    return (
      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', marginBottom: '32px' }}>
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} style={{
            width: '6px', height: '6px', borderRadius: '50%',
            background: i === step ? '#7c3aed' : i < step ? 'rgba(124,58,237,0.4)' : 'rgba(124,58,237,0.15)',
            transition: 'all 0.2s',
          }} />
        ))}
      </div>
    );
  }

  function BackButton() {
    return (
      <button
        onClick={() => setStep((s) => s - 1)}
        style={{
          background: 'transparent', border: 'none', cursor: 'pointer',
          color: '#6d28d9', fontSize: '20px', padding: '4px', lineHeight: 1,
        }}
      >
        ←
      </button>
    );
  }

  function NextButton({ onClick, label = 'Continue →', disabled = false }) {
    return (
      <button
        onClick={onClick}
        disabled={disabled || isRecording || isCleaningUp}
        style={{
          width: '100%',
          padding: '14px',
          borderRadius: '20px',
          background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
          color: 'white',
          fontSize: '15px',
          fontFamily: 'var(--font-inter)',
          fontWeight: 500,
          border: 'none',
          cursor: disabled || isRecording || isCleaningUp ? 'not-allowed' : 'pointer',
          opacity: disabled || isRecording || isCleaningUp ? 0.5 : 1,
          boxShadow: '0 4px 20px rgba(124,58,237,0.3)',
          marginTop: '8px',
        }}
      >
        {label}
      </button>
    );
  }

  function SkipButton({ onClick }) {
    return (
      <button
        onClick={onClick}
        style={{
          background: 'transparent', border: 'none', cursor: 'pointer',
          color: 'rgba(109,40,217,0.4)', fontSize: '13px',
          fontFamily: 'var(--font-inter)', padding: '8px',
          width: '100%', marginTop: '4px',
        }}
      >
        Skip
      </button>
    );
  }

  const questionStyle = {
    fontFamily: 'var(--font-playfair)',
    fontStyle: 'italic',
    fontSize: '28px',
    color: '#2d1b69',
    lineHeight: '1.3',
    marginBottom: '8px',
    marginTop: 0,
  };

  const subtextStyle = {
    color: 'rgba(109,40,217,0.55)',
    fontSize: '14px',
    lineHeight: '1.6',
    fontFamily: 'var(--font-inter)',
    marginBottom: '28px',
    marginTop: 0,
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 50,
      overflowY: 'auto',
      background: 'linear-gradient(135deg, #e8e4f8 0%, #d4c9f5 25%, #c5b8f0 50%, #b8a8eb 75%, #a896e8 100%)',
    }}>
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>

      <div style={{
        maxWidth: '430px', margin: '0 auto',
        paddingTop: '60px', paddingBottom: '40px',
        paddingLeft: '28px', paddingRight: '28px',
      }}>

        {/* SCREEN 0 — WELCOME */}
        {step === 0 && (
          <div>
            <p style={{
              fontFamily: 'var(--font-playfair)',
              fontStyle: 'italic',
              fontSize: '36px',
              color: '#2d1b69',
              textAlign: 'center',
              marginBottom: '32px',
              lineHeight: '1.2',
            }}>
              Before we begin.
            </p>
            <p style={{
              color: 'rgba(109,40,217,0.6)',
              fontSize: '15px',
              lineHeight: '1.8',
              fontFamily: 'var(--font-inter)',
              textAlign: 'center',
              marginBottom: '48px',
            }}>
              Thought Thread gets smarter the more you use it.<br />
              Your first few entries will be analyzed individually.<br />
              After 5 thoughts, patterns start forming.<br />
              After 2 weeks, the insights get genuinely personal.<br />
              <br />
              This works best when you are honest,<br />
              not when you write what sounds good.
            </p>
            <button
              onClick={() => setStep(1)}
              style={{
                width: '100%', padding: '16px',
                borderRadius: '20px',
                background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
                color: 'white', fontSize: '16px',
                fontFamily: 'var(--font-inter)', fontWeight: 500,
                border: 'none', cursor: 'pointer',
                boxShadow: '0 4px 24px rgba(124,58,237,0.35)',
              }}
            >
              Let&apos;s start →
            </button>
          </div>
        )}

        {/* SCREEN 1 — NAME */}
        {step === 1 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <BackButton />
              <div style={{ flex: 1 }}><ProgressDots /></div>
              <div style={{ width: '28px' }} />
            </div>

            <p style={questionStyle}>What should we call you?</p>
            <p style={subtextStyle}>Just your first name is fine.</p>

            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '32px' }}>
              <input
                type="text"
                placeholder="Your name..."
                value={answers.display_name}
                onChange={(e) => setAnswer('display_name', e.target.value)}
                style={{ ...inputStyle, flex: 1 }}
              />
              <MicButton value={answers.display_name} onUpdate={(v) => setAnswer('display_name', v)} />
            </div>

            {isRecording && <p style={{ color: '#ef4444', fontSize: '12px', fontFamily: 'var(--font-inter)', marginBottom: '8px' }}>Recording...</p>}
            {isCleaningUp && <p style={{ color: 'rgba(109,40,217,0.5)', fontSize: '12px', fontFamily: 'var(--font-inter)', marginBottom: '8px' }}>Cleaning up...</p>}

            <NextButton onClick={() => setStep(2)} />
            <SkipButton onClick={() => setStep(2)} />
          </div>
        )}

        {/* SCREEN 2 — PRIMARY USE */}
        {step === 2 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <BackButton />
              <div style={{ flex: 1 }}><ProgressDots /></div>
              <div style={{ width: '28px' }} />
            </div>

            <p style={questionStyle}>What brings you to Thought Thread?</p>
            <p style={subtextStyle}>Choose one or write your own.</p>

            {PRIMARY_USE_OPTIONS.map((opt) => (
              <button
                key={opt}
                onClick={() => setAnswer('primary_use', answers.primary_use === opt ? '' : opt)}
                style={answers.primary_use === opt ? pillActive : pillInactive}
              >
                {opt}
              </button>
            ))}

            <p style={{ color: 'rgba(109,40,217,0.5)', fontSize: '13px', fontFamily: 'var(--font-inter)', marginTop: '16px', marginBottom: '8px' }}>
              Or describe it yourself:
            </p>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', marginBottom: '24px' }}>
              <textarea
                placeholder="In your own words..."
                value={answers.primary_use_custom}
                onChange={(e) => setAnswer('primary_use_custom', e.target.value)}
                style={{ ...textareaStyle, flex: 1 }}
              />
              <MicButton value={answers.primary_use_custom} onUpdate={(v) => setAnswer('primary_use_custom', v)} />
            </div>

            {isRecording && <p style={{ color: '#ef4444', fontSize: '12px', fontFamily: 'var(--font-inter)', marginBottom: '8px' }}>Recording...</p>}

            <NextButton onClick={() => setStep(3)} />
            <SkipButton onClick={() => setStep(3)} />
          </div>
        )}

        {/* SCREEN 3 — MAIN TOPICS */}
        {step === 3 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <BackButton />
              <div style={{ flex: 1 }}><ProgressDots /></div>
              <div style={{ width: '28px' }} />
            </div>

            <p style={questionStyle}>What will you mainly think out loud about?</p>
            <p style={subtextStyle}>Select all that apply.</p>

            {MAIN_TOPICS_OPTIONS.map((opt) => (
              <button
                key={opt}
                onClick={() => toggleTopic(opt)}
                style={answers.main_topics.includes(opt) ? pillActive : pillInactive}
              >
                {opt}
              </button>
            ))}

            {answers.main_topics.includes('A specific person in my life') && (
              <div style={{ marginTop: '16px', padding: '16px', background: 'rgba(255,255,255,0.3)', borderRadius: '16px' }}>
                <p style={{ color: 'rgba(109,40,217,0.6)', fontSize: '13px', fontFamily: 'var(--font-inter)', marginBottom: '10px', lineHeight: '1.5' }}>
                  Without describing them in detail, what is your relationship to this person?
                  <span style={{ color: 'rgba(109,40,217,0.4)' }}> (e.g. partner, parent, friend, coworker)</span>
                </p>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                  <input
                    type="text"
                    placeholder="e.g. my partner"
                    value={answers.relationship_context}
                    onChange={(e) => setAnswer('relationship_context', e.target.value)}
                    style={{ ...inputStyle, flex: 1 }}
                  />
                  <MicButton value={answers.relationship_context} onUpdate={(v) => setAnswer('relationship_context', v)} />
                </div>
              </div>
            )}

            <p style={{ color: 'rgba(109,40,217,0.5)', fontSize: '13px', fontFamily: 'var(--font-inter)', marginTop: '16px', marginBottom: '8px' }}>
              Anything else you want to add:
            </p>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', marginBottom: '24px' }}>
              <textarea
                placeholder="Optional..."
                value={answers.main_topics_custom}
                onChange={(e) => setAnswer('main_topics_custom', e.target.value)}
                style={{ ...textareaStyle, flex: 1 }}
              />
              <MicButton value={answers.main_topics_custom} onUpdate={(v) => setAnswer('main_topics_custom', v)} />
            </div>

            {isRecording && <p style={{ color: '#ef4444', fontSize: '12px', fontFamily: 'var(--font-inter)', marginBottom: '8px' }}>Recording...</p>}

            <NextButton onClick={() => setStep(4)} />
            <SkipButton onClick={() => setStep(4)} />
          </div>
        )}

        {/* SCREEN 4 — THINKING STYLE */}
        {step === 4 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <BackButton />
              <div style={{ flex: 1 }}><ProgressDots /></div>
              <div style={{ width: '28px' }} />
            </div>

            <p style={questionStyle}>How would you describe how you think?</p>
            <p style={subtextStyle}>Choose the one that feels most like you.</p>

            {THINKING_STYLE_OPTIONS.map((opt) => (
              <button
                key={opt}
                onClick={() => setAnswer('thinking_style', answers.thinking_style === opt ? '' : opt)}
                style={answers.thinking_style === opt ? pillActive : pillInactive}
              >
                {opt}
              </button>
            ))}

            <p style={{ color: 'rgba(109,40,217,0.5)', fontSize: '13px', fontFamily: 'var(--font-inter)', marginTop: '16px', marginBottom: '8px' }}>
              Or describe it yourself:
            </p>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', marginBottom: '24px' }}>
              <textarea
                placeholder="In your own words..."
                value={answers.relationship_custom}
                onChange={(e) => setAnswer('relationship_custom', e.target.value)}
                style={{ ...textareaStyle, flex: 1 }}
              />
              <MicButton value={answers.relationship_custom} onUpdate={(v) => setAnswer('relationship_custom', v)} />
            </div>

            {isRecording && <p style={{ color: '#ef4444', fontSize: '12px', fontFamily: 'var(--font-inter)', marginBottom: '8px' }}>Recording...</p>}

            <NextButton onClick={() => setStep(5)} />
            <SkipButton onClick={() => setStep(5)} />
          </div>
        )}

        {/* SCREEN 5 — FINISH */}
        {step === 5 && (
          <div style={{ textAlign: 'center' }}>
            <ProgressDots />

            <p style={{
              fontFamily: 'var(--font-playfair)',
              fontStyle: 'italic',
              fontSize: '40px',
              color: '#2d1b69',
              marginBottom: '20px',
              lineHeight: '1.2',
            }}>
              You&apos;re all set.
            </p>

            <p style={{
              color: 'rgba(109,40,217,0.55)',
              fontSize: '15px',
              lineHeight: '1.8',
              fontFamily: 'var(--font-inter)',
              marginBottom: '48px',
            }}>
              Your answers help Thought Thread understand you from day one. You can always update them in your profile settings.
            </p>

            <button
              onClick={handleComplete}
              disabled={saving}
              style={{
                width: '100%', padding: '16px',
                borderRadius: '20px',
                background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
                color: 'white', fontSize: '16px',
                fontFamily: 'var(--font-inter)', fontWeight: 500,
                border: 'none',
                cursor: saving ? 'not-allowed' : 'pointer',
                opacity: saving ? 0.6 : 1,
                boxShadow: '0 4px 24px rgba(124,58,237,0.35)',
              }}
            >
              {saving ? 'Saving...' : 'Start logging thoughts →'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
