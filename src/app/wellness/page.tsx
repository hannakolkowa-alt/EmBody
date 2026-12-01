'use client';

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { md3 } from '@/components/ui/MD3Theme';

interface WellnessLog {
  id: string;
  feeling_emoji: string | null;
  feeling_note: string | null;
  mood_rating: number | null;
  mood_emoji: string | null;
  supplements_taken: string | null;
  note: string | null;
  logged_at: string;
}

const FEELING_OPTIONS = [
  { emoji: '⚡', label: 'Энергично' },
  { emoji: '😌', label: 'Спокойно' },
  { emoji: '😴', label: 'Усталость' },
  { emoji: '🤒', label: 'Немножко болен' },
  { emoji: '🌪️', label: 'Стресс' },
];

const MOOD_OPTIONS = [
  { rating: 2, emoji: '😢', label: 'Плохо' },
  { rating: 4, emoji: '🙁', label: 'Так себе' },
  { rating: 6, emoji: '😐', label: 'Нормально' },
  { rating: 8, emoji: '😊', label: 'Хорошо' },
  { rating: 10, emoji: '🔥', label: 'Отлично' },
];

function getTodayDateString() {
  return new Date().toISOString().split('T')[0];
}

export default function WellnessPage() {
  const [userId, setUserId] = useState<string | null>(null);

  const [selectedFeeling, setSelectedFeeling] = useState<string>('⚡');
  const [feelingNote, setFeelingNote] = useState<string>('Энергично');
  const [moodRating, setMoodRating] = useState<number>(8);
  const [moodEmoji, setMoodEmoji] = useState<string>('😊');
  const [supplements, setSupplements] = useState<string>('');
  const [note, setNote] = useState<string>('');

  const [logs, setLogs] = useState<WellnessLog[]>([]);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  const resetWellnessState = useCallback(() => {
    setSelectedFeeling('⚡');
    setFeelingNote('Энергично');
    setMoodRating(8);
    setMoodEmoji('😊');
    setSupplements('');
    setNote('');
    setLogs([]);
    setStatusMsg('');
    setErrorMsg('');
  }, []);

  const loadLogs = useCallback(async (uid: string) => {
    const { data, error } = await supabase
      .from('wellness_logs')
      .select('*')
      .eq('user_id', uid)
      .order('logged_at', { ascending: false });

    if (error) {
      setErrorMsg(`Ошибка загрузки истории самочувствия: ${error.message}`);
    } else {
      const list = data ?? [];
      setLogs(list);

      const today = getTodayDateString();
      const todayEntry = list.find((item) => item.logged_at === today);
      if (todayEntry) {
        setSelectedFeeling(todayEntry.feeling_emoji || '⚡');
        setFeelingNote(todayEntry.feeling_note || 'Энергично');
        const safeRating = Math.min(10, Math.max(1, Number(todayEntry.mood_rating) || 8));
        setMoodRating(safeRating);
        setMoodEmoji(todayEntry.mood_emoji || '😊');
        setSupplements(todayEntry.supplements_taken || '');
        setNote(todayEntry.note || '');
      }
    }
  }, []);

  useEffect(() => {
    const savedId = localStorage.getItem('embody_user_id');
    resetWellnessState();

    if (savedId) {
      setUserId(savedId);
      loadLogs(savedId);
    } else {
      setUserId(null);
    }
  }, [loadLogs, resetWellnessState]);

  const handleSaveWellness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) {
      setErrorMsg('Не найден активный профиль пользователя.');
      return;
    }

    const clampedRating = Math.min(10, Math.max(1, Math.round(Number(moodRating) || 8)));

    setLoading(true);
    setStatusMsg('');
    setErrorMsg('');

    const today = getTodayDateString();

    const { data: existing, error: findErr } = await supabase
      .from('wellness_logs')
      .select('id')
      .eq('user_id', userId)
      .eq('logged_at', today)
      .maybeSingle();

    if (findErr) {
      setErrorMsg(`Ошибка проверки записи за сегодня: ${findErr.message}`);
      setLoading(false);
      return;
    }

    let error = null;

    if (existing) {
      const res = await supabase
        .from('wellness_logs')
        .update({
          feeling_emoji: selectedFeeling,
          feeling_note: feelingNote,
          mood_rating: clampedRating,
          mood_emoji: moodEmoji,
          supplements_taken: supplements.trim() || null,
          note: note.trim() || null,
        })
        .eq('id', existing.id)
        .eq('user_id', userId);
      error = res.error;
    } else {
      const res = await supabase.from('wellness_logs').insert([
        {
          user_id: userId,
          feeling_emoji: selectedFeeling,
          feeling_note: feelingNote,
          mood_rating: clampedRating,
          mood_emoji: moodEmoji,
          supplements_taken: supplements.trim() || null,
          note: note.trim() || null,
          logged_at: today,
        },
      ]);
      error = res.error;
    }

    if (error) {
      setErrorMsg(`Ошибка сохранения: ${error.message}`);
    } else {
      setStatusMsg('Дневник самочувствия успешно сохранен! ✅');
      await loadLogs(userId);
    }
    setLoading(false);
  };

  const cardStyle: React.CSSProperties = {
    background: md3.surface,
    padding: '2rem',
    borderRadius: md3.radius,
    border: `1px solid ${md3.border}`,
    boxShadow: '0 8px 24px rgba(56, 102, 65, 0.04)',
    minWidth: 0,
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '0.8rem 1rem',
    borderRadius: '12px',
    border: `1px solid ${md3.border}`,
    background: md3.bg,
    color: md3.textMain,
    fontSize: '1rem',
    outline: 'none',
    boxSizing: 'border-box',
    fontFamily: 'inherit',
  };

  const primaryButtonStyle: React.CSSProperties = {
    background: md3.primary,
    color: md3.onPrimary,
    padding: '0.9rem 1.5rem',
    borderRadius: '12px',
    border: 'none',
    fontWeight: 600,
    fontSize: '1rem',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    width: '100%',
    transition: 'opacity 0.2s',
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '0.95rem',
    fontWeight: 700,
    marginBottom: '0.8rem',
    color: md3.textMain,
  };

  const safeMoodRating = Math.min(10, Math.max(1, Number(moodRating) || 8));
  const moodPercent = (safeMoodRating / 10) * 100;

  return (
    <div
      className="embody-wellness-wrapper"
      style={{
        width: '100%',
        maxWidth: '100%',
        boxSizing: 'border-box',
        background: md3.bg,
        padding: '1rem',
        borderRadius: '36px',
      }}
    >
      <div style={{ marginBottom: '1.5rem', padding: '0 0.5rem' }}>
        <h1 style={{ margin: '0 0 0.5rem 0', fontSize: '1.85rem', color: md3.textMain, fontWeight: 700 }}>
          🌿 Дневник самочувствия
        </h1>
        <p style={{ margin: 0, color: md3.textMuted, fontSize: '0.95rem' }}>
          Отмечай, как ты себя чувствуешь, и следи за динамикой настроения
        </p>
      </div>

      {errorMsg && (
        <div
          style={{
            padding: '0.9rem 1.2rem',
            marginBottom: '1.25rem',
            borderRadius: '14px',
            background: '#fee2e2',
            color: '#b91c1c',
            fontSize: '0.9rem',
            fontWeight: 500,
          }}
        >
          {errorMsg}
        </div>
      )}

      <div
        className="embody-wellness-grid embody-bento-grid"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: '1.5rem', marginBottom: '1.5rem' }}
      >
        <div className="embody-span-8 embody-wellness-card" style={cardStyle}>
          <form onSubmit={handleSaveWellness} style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
            <div>
              <label style={labelStyle}>1. Как вы себя чувствуете физически?</label>
              <div
                className="embody-feeling-grid"
                style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '0.7rem' }}
              >
                {FEELING_OPTIONS.map((item) => {
                  const isSelected = selectedFeeling === item.emoji;
                  return (
                    <button
                      type="button"
                      key={item.emoji}
                      onClick={() => {
                        setSelectedFeeling(item.emoji);
                        setFeelingNote(item.label);
                      }}
                      style={{
                        padding: '0.95rem 0.5rem',
                        borderRadius: '16px',
                        cursor: 'pointer',
                        border: isSelected ? `2px solid ${md3.primary}` : `1px solid ${md3.border}`,
                        background: isSelected ? md3.primaryContainer : md3.bg,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '0.4rem',
                        transition: 'all 0.2s',
                        minWidth: 0,
                      }}
                    >
                      <span style={{ fontSize: '1.7rem' }}>{item.emoji}</span>
                      <span
                        style={{
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          color: isSelected ? md3.primary : md3.textMuted,
                          textAlign: 'center',
                          lineHeight: 1.2,
                        }}
                      >
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label style={labelStyle}>
                2. Настроение{' '}
                <span style={{ color: md3.primary, fontWeight: 800 }}>{safeMoodRating}/10</span> {moodEmoji}
              </label>
              <div
                className="embody-mood-grid"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))',
                  gap: '0.7rem',
                  marginBottom: '1.2rem',
                }}
              >
                {MOOD_OPTIONS.map((item) => {
                  const isSelected = safeMoodRating === item.rating;
                  return (
                    <button
                      type="button"
                      key={item.rating}
                      onClick={() => {
                        setMoodRating(item.rating);
                        setMoodEmoji(item.emoji);
                      }}
                      style={{
                        padding: '0.85rem 0.5rem',
                        borderRadius: '16px',
                        cursor: 'pointer',
                        border: isSelected ? `2px solid ${md3.primary}` : `1px solid ${md3.border}`,
                        background: isSelected ? md3.primaryContainer : md3.bg,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '0.3rem',
                        transition: 'all 0.2s',
                        minWidth: 0,
                      }}
                    >
                      <span style={{ fontSize: '1.55rem' }}>{item.emoji}</span>
                      <span
                        style={{
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          color: isSelected ? md3.primary : md3.textMuted,
                        }}
                      >
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <input
                type="range"
                min="1"
                max="10"
                value={safeMoodRating}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setMoodRating(val);
                  if (val <= 3) setMoodEmoji('😢');
                  else if (val <= 5) setMoodEmoji('😐');
                  else if (val <= 8) setMoodEmoji('😊');
                  else setMoodEmoji('🔥');
                }}
                style={{
                  width: '100%',
                  accentColor: md3.primary,
                  height: '6px',
                  cursor: 'pointer',
                }}
              />
            </div>

            <div>
              <label style={labelStyle}>3. Прием витаминов и БАДов</label>
              <input
                type="text"
                value={supplements}
                onChange={(e) => setSupplements(e.target.value)}
                placeholder="Например: Омега-3, Витамин D3, Магний"
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>4. Заметки за день</label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                placeholder="Как прошёл день, уровень энергии, мысли..."
                style={{ ...inputStyle, resize: 'vertical', minHeight: '90px' }}
              />
            </div>

            {statusMsg && (
              <div
                style={{
                  padding: '1rem',
                  borderRadius: '12px',
                  background: '#dcfce7',
                  color: '#166534',
                  fontSize: '0.9rem',
                  fontWeight: 500,
                }}
              >
                {statusMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !userId}
              style={{ ...primaryButtonStyle, opacity: loading || !userId ? 0.7 : 1 }}
            >
              {loading ? 'Сохранение...' : 'Сохранить отметку дня ✅'}
            </button>
          </form>
        </div>

        <div className="embody-span-4" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', minWidth: 0 }}>
          <div
            className="embody-wellness-card"
            style={{
              ...cardStyle,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              background: `linear-gradient(135deg, ${md3.surface} 0%, ${md3.primaryContainer} 150%)`,
            }}
          >
            <h3 style={{ margin: '0 0 1.25rem 0', color: md3.textMain, fontSize: '1.1rem', fontWeight: 700 }}>
              Настроение сейчас
            </h3>

            <div
              style={{
                width: '170px',
                height: '170px',
                borderRadius: '50%',
                background: `conic-gradient(${md3.primary} ${moodPercent * 3.6}deg, ${md3.surfaceVariant} 0deg)`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 15px 35px rgba(56, 102, 65, 0.15)',
                marginBottom: '1.25rem',
              }}
            >
              <div
                style={{
                  width: '142px',
                  height: '142px',
                  background: md3.surface,
                  borderRadius: '50%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: 'inset 0 4px 10px rgba(0,0,0,0.05)',
                }}
              >
                <span style={{ fontSize: '2.7rem', lineHeight: 1 }}>{moodEmoji}</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: md3.textMain, marginTop: '0.3rem' }}>
                  {safeMoodRating}/10
                </span>
              </div>
            </div>

            <div
              style={{
                background: md3.primaryContainer,
                color: md3.primary,
                padding: '0.6rem 1.2rem',
                borderRadius: '20px',
                fontWeight: 700,
                fontSize: '0.9rem',
              }}
            >
              {selectedFeeling} {feelingNote}
            </div>
          </div>

          <div className="embody-wellness-card" style={{ ...cardStyle, background: md3.bg }}>
            <h3 style={{ margin: '0 0 1rem 0', color: md3.textMain, fontSize: '1.1rem', fontWeight: 700 }}>
              Сегодня
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.8rem 1rem',
                  background: md3.surface,
                  borderRadius: '12px',
                  border: `1px solid ${md3.border}`,
                }}
              >
                <span style={{ fontSize: '0.85rem', color: md3.textMuted, fontWeight: 500, flexShrink: 0 }}>
                  💊 Витамины
                </span>
                <strong
                  style={{
                    color: md3.textMain,
                    fontSize: '0.85rem',
                    textAlign: 'right',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {supplements || '—'}
                </strong>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.8rem 1rem',
                  background: md3.surface,
                  borderRadius: '12px',
                  border: `1px solid ${md3.border}`,
                }}
              >
                <span style={{ fontSize: '0.85rem', color: md3.textMuted, fontWeight: 500, flexShrink: 0 }}>
                  📝 Заметка
                </span>
                <strong
                  style={{
                    color: md3.textMain,
                    fontSize: '0.85rem',
                    textAlign: 'right',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {note ? 'Есть' : '—'}
                </strong>
              </div>
            </div>
          </div>
        </div>

        <div className="embody-span-12 embody-wellness-card" style={cardStyle}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '1.25rem',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <h3 style={{ margin: 0, color: md3.textMain, fontSize: '1.25rem', fontWeight: 700 }}>
              📅 История самочувствия
            </h3>
            <span
              style={{
                fontSize: '0.8rem',
                color: md3.textMuted,
                background: md3.surfaceVariant,
                padding: '0.4rem 0.8rem',
                borderRadius: '8px',
                fontWeight: 500,
              }}
            >
              Всего записей: {logs.length}
            </span>
          </div>

          {logs.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '2.5rem 1.25rem',
                background: md3.bg,
                borderRadius: '16px',
              }}
            >
              <div style={{ fontSize: '2.2rem', marginBottom: '0.5rem' }}>📖</div>
              <p style={{ color: md3.textMuted, fontSize: '0.95rem', margin: 0 }}>
                Пока нет записей. Сохрани первую отметку дня выше ☝️
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '1rem' }}>
              {logs.map((log, index) => {
                const isLatest = index === 0;
                return (
                  <div
                    key={log.id}
                    style={{
                      padding: '1.25rem',
                      background: isLatest ? md3.primaryContainer : md3.bg,
                      borderRadius: '20px',
                      border: `1px solid ${isLatest ? md3.primary : md3.border}`,
                      position: 'relative',
                      transition: 'transform 0.2s',
                    }}
                  >
                    {isLatest && (
                      <div
                        style={{
                          position: 'absolute',
                          top: '-10px',
                          right: '15px',
                          background: md3.primary,
                          color: md3.onPrimary,
                          fontSize: '0.7rem',
                          padding: '0.25rem 0.7rem',
                          borderRadius: '10px',
                          fontWeight: 700,
                        }}
                      >
                        Сегодня
                      </div>
                    )}

                    <div style={{ fontSize: '0.8rem', color: md3.textMuted, marginBottom: '0.8rem', fontWeight: 600 }}>
                      📅 {log.logged_at}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
                      <div
                        style={{
                          width: '48px',
                          height: '48px',
                          borderRadius: '14px',
                          background: md3.surface,
                          border: `1px solid ${md3.border}`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '1.45rem',
                          flexShrink: 0,
                        }}
                        title={log.feeling_note || ''}
                      >
                        {log.feeling_emoji || '⚡'}
                      </div>
                      <div>
                        <div style={{ fontSize: '1.45rem', lineHeight: 1 }}>{log.mood_emoji || '😊'}</div>
                        <div style={{ fontSize: '0.85rem', color: md3.textMuted, fontWeight: 600, marginTop: '0.2rem' }}>
                          {log.mood_rating}/10
                        </div>
                      </div>
                    </div>

                    {log.supplements_taken && (
                      <div
                        style={{
                          fontSize: '0.82rem',
                          color: md3.textMain,
                          marginTop: '0.6rem',
                          padding: '0.5rem 0.7rem',
                          background: md3.surface,
                          borderRadius: '10px',
                          border: `1px solid ${md3.border}`,
                          wordBreak: 'break-word',
                        }}
                      >
                        💊 {log.supplements_taken}
                      </div>
                    )}

                    {log.note && (
                      <div
                        style={{
                          fontSize: '0.85rem',
                          color: md3.textMuted,
                          marginTop: '0.5rem',
                          lineHeight: 1.4,
                          wordBreak: 'break-word',
                        }}
                      >
                        💬 {log.note}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}