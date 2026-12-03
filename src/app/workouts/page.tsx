'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { md3 } from '@/components/ui/MD3Theme';

interface WorkoutLog {
  id: string;
  activity_type: string;
  duration_minutes: number;
  calories_burned: number;
  logged_at: string;
}

interface WorkoutItem {
  id: string;
  author_id: string;
  title: string;
  category: string;
  image_url: string | null;
  youtube_url: string | null;
  is_published: boolean;
  created_at: string;
}

const ACTIVITY_TYPES = [
  { label: 'Ходьба', kcalPerMin: 5 },
  { label: 'Бег', kcalPerMin: 10 },
  { label: 'Силовая тренировка', kcalPerMin: 8 },
  { label: 'Кардио', kcalPerMin: 9 },
  { label: 'Пилатес', kcalPerMin: 6 },
  { label: 'Йога', kcalPerMin: 4 },
  { label: 'Другое', kcalPerMin: 7 },
];

const WORKOUT_CATEGORIES = ['Все', 'Мои тренировки', 'Сохраненные', 'Силовые', 'Кардио', 'Пилатес', 'Йога'];
const DEFAULT_BURN_TARGET = 500;

function getBurnTargetStorageKey(uid: string) {
  return `embody_burn_target_${uid}`;
}

function normalizeBurnTarget(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 50 || num > 10000) {
    return DEFAULT_BURN_TARGET;
  }
  return Math.round(num);
}

function getTodayUtcRange() {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  const todayStr = `${year}-${month}-${day}`;

  const nextDay = new Date(Date.UTC(year, now.getUTCMonth(), now.getUTCDate() + 1));
  const nextYear = nextDay.getUTCFullYear();
  const nextMonth = String(nextDay.getUTCMonth() + 1).padStart(2, '0');
  const nextDayNum = String(nextDay.getUTCDate()).padStart(2, '0');

  return {
    startIso: `${todayStr}T00:00:00.000Z`,
    endIso: `${nextYear}-${nextMonth}-${nextDayNum}T00:00:00.000Z`,
  };
}

function useAnimatedNumber(target: number, duration = 650) {
  const [value, setValue] = useState(0);
  const currentRef = useRef(0);

  useEffect(() => {
    const safeTarget = Number.isFinite(target) ? Math.round(target) : 0;
    const start = performance.now();
    const initial = currentRef.current;
    const diff = safeTarget - initial;

    if (diff === 0) return;

    let frameId: number;

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, Math.max(0, elapsed / duration));
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextValue = Math.round(initial + diff * eased);

      currentRef.current = nextValue;
      setValue(nextValue);

      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [target, duration]);

  return value;
}

export default function WorkoutsPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'tracker' | 'catalog'>('tracker');

  const [calorieBurnTarget, setCalorieBurnTarget] = useState<number>(DEFAULT_BURN_TARGET);
  const [customTargetInput, setCustomTargetInput] = useState<string>(String(DEFAULT_BURN_TARGET));
  const [savingTarget, setSavingTarget] = useState<boolean>(false);

  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLog[]>([]);
  const [selectedActivity, setSelectedActivity] = useState(ACTIVITY_TYPES[0].label);
  const [durationMin, setDurationMin] = useState<string>('30');

  const [workouts, setWorkouts] = useState<WorkoutItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('Все');
  const [savedWorkoutIds, setSavedWorkoutIds] = useState<string[]>([]);
  const [likedWorkoutIds, setLikedWorkoutIds] = useState<string[]>([]);

  const [showAddModal, setShowAddModal] = useState(false);
  const [workoutTitle, setWorkoutTitle] = useState('');
  const [workoutCategory, setWorkoutCategory] = useState('Силовые');
  const [workoutImageUrl, setWorkoutImageUrl] = useState('');
  const [workoutYoutubeUrl, setWorkoutYoutubeUrl] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const resetWorkoutsState = useCallback(() => {
    setCalorieBurnTarget(DEFAULT_BURN_TARGET);
    setCustomTargetInput(String(DEFAULT_BURN_TARGET));
    setWorkoutLogs([]);
    setWorkouts([]);
    setSavedWorkoutIds([]);
    setLikedWorkoutIds([]);
    setStatusMsg('');
    setErrorMsg('');
  }, []);

  const loadBurnTarget = useCallback(async (uid: string) => {
    const storageKey = getBurnTargetStorageKey(uid);
    const localRaw = localStorage.getItem(storageKey);
    const localTarget = localRaw ? normalizeBurnTarget(localRaw) : DEFAULT_BURN_TARGET;

    setCalorieBurnTarget(localTarget);
    setCustomTargetInput(String(localTarget));

    const { data, error } = await supabase
      .from('users')
      .select('daily_burn_target_kcal')
      .eq('id', uid)
      .maybeSingle();

    if (!error && data?.daily_burn_target_kcal != null) {
      const dbTarget = normalizeBurnTarget(data.daily_burn_target_kcal);
      setCalorieBurnTarget(dbTarget);
      setCustomTargetInput(String(dbTarget));
      localStorage.setItem(storageKey, String(dbTarget));
    }
  }, []);

  const persistBurnTarget = useCallback(
    async (rawValue: string | number) => {
      const nextTarget = normalizeBurnTarget(rawValue);
      setCalorieBurnTarget(nextTarget);
      setCustomTargetInput(String(nextTarget));

      if (!userId) return;

      localStorage.setItem(getBurnTargetStorageKey(userId), String(nextTarget));
      setSavingTarget(true);

      const { error } = await supabase
        .from('users')
        .update({ daily_burn_target_kcal: nextTarget })
        .eq('id', userId);

      setSavingTarget(false);

      if (error && !error.message.includes('daily_burn_target_kcal')) {
        setErrorMsg(`Ошибка сохранения цели калорий: ${error.message}`);
      }
    },
    [userId]
  );

  const loadTodayLogs = useCallback(async (uid: string) => {
    const { startIso, endIso } = getTodayUtcRange();
    const { data, error } = await supabase
      .from('workout_logs')
      .select('*')
      .eq('user_id', uid)
      .gte('logged_at', startIso)
      .lt('logged_at', endIso)
      .order('logged_at', { ascending: false });

    if (error) {
      setErrorMsg(`Ошибка загрузки тренировок: ${error.message}`);
    } else {
      setWorkoutLogs(data ?? []);
    }
  }, []);

  const loadWorkouts = useCallback(async (uid: string) => {
    const { data: allWorkouts, error: wErr } = await supabase
      .from('workouts')
      .select('*')
      .order('created_at', { ascending: false });

    if (wErr) {
      setErrorMsg(`Ошибка загрузки каталога: ${wErr.message}`);
    } else {
      setWorkouts(allWorkouts ?? []);
    }

    const { data: saved, error: sErr } = await supabase
      .from('saved_items')
      .select('item_id')
      .eq('user_id', uid)
      .eq('item_type', 'workout');

    if (!sErr) {
      setSavedWorkoutIds((saved ?? []).map((s) => s.item_id));
    }
  }, []);

  useEffect(() => {
    const savedId = localStorage.getItem('embody_user_id');
    resetWorkoutsState();

    if (savedId) {
      setUserId(savedId);
      loadBurnTarget(savedId);
      loadTodayLogs(savedId);
      loadWorkouts(savedId);
    } else {
      setUserId(null);
    }
  }, [loadBurnTarget, loadTodayLogs, loadWorkouts, resetWorkoutsState]);

  const currentKcalBurn = () => {
    const act = ACTIVITY_TYPES.find((a) => a.label === selectedActivity) || ACTIVITY_TYPES[0];
    const mins = Math.max(0, Number(durationMin) || 0);
    return Math.round(act.kcalPerMin * mins);
  };

  const handleLogActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;

    const mins = Number(durationMin);
    if (!Number.isFinite(mins) || mins <= 0 || mins > 1440) {
      setErrorMsg('Длительность должна быть от 1 до 1440 минут.');
      return;
    }

    setErrorMsg('');
    const burned = currentKcalBurn();

    const { error } = await supabase.from('workout_logs').insert([
      {
        user_id: userId,
        activity_type: selectedActivity,
        duration_minutes: Math.round(mins),
        calories_burned: burned,
      },
    ]);

    if (!error) {
      await loadTodayLogs(userId);
      setDurationMin('30');
    } else {
      setErrorMsg(`Ошибка записи активности: ${error.message}`);
    }
  };

  const handleDeleteLog = async (id: string) => {
    if (!userId) return;
    setErrorMsg('');

    const { error } = await supabase.from('workout_logs').delete().eq('id', id).eq('user_id', userId);
    if (error) {
      setErrorMsg(`Ошибка удаления активности: ${error.message}`);
      return;
    }

    await loadTodayLogs(userId);
  };

  const handleCreateWorkout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !workoutTitle.trim()) return;

    setLoading(true);
    setStatusMsg('');

    const { error } = await supabase.from('workouts').insert([
      {
        author_id: userId,
        title: workoutTitle.trim(),
        category: workoutCategory,
        image_url: workoutImageUrl.trim() || null,
        youtube_url: workoutYoutubeUrl.trim() || null,
        is_published: true,
      },
    ]);

    if (error) {
      setStatusMsg(`Ошибка: ${error.message}`);
    } else {
      setWorkoutTitle('');
      setWorkoutImageUrl('');
      setWorkoutYoutubeUrl('');
      setShowAddModal(false);
      await loadWorkouts(userId);
    }
    setLoading(false);
  };

  const handleToggleLike = (workoutId: string) => {
    if (!userId) return;
    setLikedWorkoutIds((prev) =>
      prev.includes(workoutId) ? prev.filter((id) => id !== workoutId) : [...prev, workoutId]
    );
  };

  const handleToggleSave = async (workoutId: string) => {
    if (!userId) return;
    setErrorMsg('');
    const isSaved = savedWorkoutIds.includes(workoutId);

    if (isSaved) {
      const { error } = await supabase
        .from('saved_items')
        .delete()
        .eq('user_id', userId)
        .eq('item_type', 'workout')
        .eq('item_id', workoutId);

      if (!error) {
        setSavedWorkoutIds((prev) => prev.filter((id) => id !== workoutId));
      } else {
        setErrorMsg(`Ошибка удаления из избранного: ${error.message}`);
      }
    } else {
      const { error } = await supabase
        .from('saved_items')
        .insert([{ user_id: userId, item_type: 'workout', item_id: workoutId }]);

      if (!error) {
        setSavedWorkoutIds((prev) => [...prev, workoutId]);
      } else {
        setErrorMsg(`Ошибка сохранения тренировки: ${error.message}`);
      }
    }
  };

  const safeBurnTarget = normalizeBurnTarget(calorieBurnTarget);
  const totalCaloriesBurned = workoutLogs.reduce((sum, item) => sum + (Number(item.calories_burned) || 0), 0);
  const burnPercent = Math.min(100, Math.max(0, Math.round((totalCaloriesBurned / safeBurnTarget) * 100)));
  const animatedBurnPercent = useAnimatedNumber(burnPercent, 700);

  const filteredWorkouts = workouts.filter((w) => {
    if (selectedCategory === 'Все') return true;
    if (selectedCategory === 'Мои тренировки') return w.author_id === userId;
    if (selectedCategory === 'Сохраненные') return savedWorkoutIds.includes(w.id);
    return w.category === selectedCategory;
  });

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
    padding: '0.8rem 1.5rem',
    borderRadius: '12px',
    border: 'none',
    fontWeight: 600,
    fontSize: '0.95rem',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    transition: 'opacity 0.2s',
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '0.8rem',
    fontWeight: 600,
    marginBottom: '0.4rem',
    color: md3.textMuted,
  };

  return (
    <div
      className="embody-workouts-wrapper"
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
          💪 Активность и тренировки
        </h1>
        <p style={{ margin: 0, color: md3.textMuted, fontSize: '0.95rem' }}>
          Записывай тренировки и находи новые программы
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
        className="embody-workouts-tabs"
        style={{
          display: 'flex',
          gap: '0.4rem',
          background: md3.surface,
          padding: '0.45rem',
          borderRadius: '20px',
          border: `1px solid ${md3.border}`,
          width: 'fit-content',
          maxWidth: '100%',
          margin: '0 auto 1.75rem auto',
          boxSizing: 'border-box',
        }}
      >
        {[
          { id: 'tracker', label: '🔥 Дневник активности' },
          { id: 'catalog', label: '📚 Каталог тренировок' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as 'tracker' | 'catalog')}
            style={{
              padding: '0.7rem 1.35rem',
              borderRadius: '16px',
              border: 'none',
              fontWeight: 600,
              fontSize: '0.9rem',
              cursor: 'pointer',
              transition: 'all 0.2s',
              background: activeTab === tab.id ? md3.primary : 'transparent',
              color: activeTab === tab.id ? md3.onPrimary : md3.textMuted,
              minWidth: 0,
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'tracker' && (
        <div
          key="tracker"
          className="embody-workouts-grid embody-bento-grid embody-anim-tab"
          style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: '1.5rem' }}
        >
          <div
            className="embody-span-8 embody-workouts-card"
            style={{
              ...cardStyle,
              background: `linear-gradient(135deg, ${md3.surface} 0%, ${md3.primaryContainer} 150%)`,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                marginBottom: '1.5rem',
                flexWrap: 'wrap',
                gap: '1rem',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <h3 style={{ margin: '0 0 0.4rem 0', color: md3.textMain, fontSize: '1.35rem', fontWeight: 700 }}>
                  Расход калорий
                </h3>
                <p style={{ margin: 0, color: md3.textMuted, fontSize: '0.9rem' }}>
                  {totalCaloriesBurned >= safeBurnTarget
                    ? '🎉 Цель по расходу энергии выполнена!'
                    : '💪 Продолжай в том же духе!'}
                </p>
              </div>

              <div
                style={{
                  background: md3.surface,
                  padding: '0.5rem 0.9rem',
                  borderRadius: '12px',
                  border: `1px solid ${md3.border}`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  flexShrink: 0,
                }}
              >
                <span style={{ fontSize: '0.8rem', color: md3.textMuted, fontWeight: 500 }}>Цель:</span>
                <input
                  type="number"
                  min={50}
                  max={10000}
                  value={customTargetInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomTargetInput(val);
                    const parsed = Number(val);
                    if (Number.isFinite(parsed) && parsed >= 50 && parsed <= 10000) {
                      setCalorieBurnTarget(Math.round(parsed));
                      if (userId) {
                        localStorage.setItem(getBurnTargetStorageKey(userId), String(Math.round(parsed)));
                      }
                    }
                  }}
                  onBlur={() => {
                    void persistBurnTarget(customTargetInput);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void persistBurnTarget(customTargetInput);
                      e.currentTarget.blur();
                    }
                  }}
                  style={{
                    width: '68px',
                    padding: '0.3rem 0.45rem',
                    borderRadius: '8px',
                    border: `1px solid ${md3.border}`,
                    textAlign: 'center',
                    background: md3.bg,
                    color: md3.textMain,
                    fontWeight: 700,
                    fontSize: '0.95rem',
                  }}
                />
                <span style={{ fontSize: '0.8rem', color: md3.textMuted, fontWeight: 500 }}>
                  {savingTarget ? 'ккал ✓...' : 'ккал'}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '1.75rem', flexWrap: 'wrap', justifyContent: 'center' }}>
              <div
                style={{
                  width: '185px',
                  height: '185px',
                  borderRadius: '50%',
                  background: `conic-gradient(${md3.primary} ${animatedBurnPercent * 3.6}deg, ${md3.surfaceVariant} 0deg)`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 15px 35px rgba(56, 102, 65, 0.15)',
                  flexShrink: 0,
                }}
              >
                <div
                  style={{
                    width: '156px',
                    height: '156px',
                    background: md3.surface,
                    borderRadius: '50%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: 'inset 0 4px 10px rgba(0,0,0,0.05)',
                  }}
                >
                  <span style={{ fontSize: '2.3rem', fontWeight: 800, color: md3.textMain }}>
                    {animatedBurnPercent}%
                  </span>
                  <span style={{ fontSize: '0.85rem', color: md3.textMuted, fontWeight: 500 }}>выполнено</span>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', minWidth: '140px' }}>
                <div>
                  <div style={{ fontSize: '0.85rem', color: md3.textMuted, marginBottom: '0.2rem', fontWeight: 500 }}>
                    Сожжено
                  </div>
                  <div style={{ fontSize: '1.7rem', fontWeight: 800, color: md3.primary }}>
                    {totalCaloriesBurned}{' '}
                    <span style={{ fontSize: '0.95rem', color: md3.textMuted, fontWeight: 500 }}>ккал</span>
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.85rem', color: md3.textMuted, marginBottom: '0.2rem', fontWeight: 500 }}>
                    Осталось до цели
                  </div>
                  <div style={{ fontSize: '1.35rem', fontWeight: 700, color: md3.textMain }}>
                    {Math.max(0, safeBurnTarget - totalCaloriesBurned)}{' '}
                    <span style={{ fontSize: '0.9rem', color: md3.textMuted, fontWeight: 500 }}>ккал</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="embody-span-4 embody-workouts-card" style={cardStyle}>
            <h3 style={{ margin: '0 0 1.2rem 0', color: md3.textMain, fontSize: '1.2rem', fontWeight: 700 }}>
              Записать активность
            </h3>

            <form onSubmit={handleLogActivity} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={labelStyle}>Тип активности</label>
                <select
                  value={selectedActivity}
                  onChange={(e) => setSelectedActivity(e.target.value)}
                  style={{ ...inputStyle, cursor: 'pointer' }}
                >
                  {ACTIVITY_TYPES.map((a) => (
                    <option key={a.label} value={a.label}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={labelStyle}>Длительность (минут)</label>
                <input
                  type="number"
                  value={durationMin}
                  onChange={(e) => setDurationMin(e.target.value)}
                  min="1"
                  max="1440"
                  style={inputStyle}
                />
              </div>

              <div
                style={{
                  background: md3.primaryContainer,
                  padding: '0.95rem 1rem',
                  borderRadius: '12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.5rem',
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: '0.85rem', color: md3.primary, fontWeight: 600 }}>Сожжётся примерно:</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: md3.primary }}>
                  {currentKcalBurn()} ккал
                </span>
              </div>

              <button
                type="submit"
                disabled={!userId}
                style={{ ...primaryButtonStyle, width: '100%', padding: '0.9rem', opacity: !userId ? 0.6 : 1 }}
              >
                + Записать
              </button>
            </form>
          </div>

          <div className="embody-span-12 embody-workouts-card" style={cardStyle}>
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
                Активность сегодня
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
                Записей: {workoutLogs.length}
              </span>
            </div>

            {workoutLogs.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '2.5rem 1.25rem',
                  background: md3.bg,
                  borderRadius: '16px',
                }}
              >
                <div style={{ fontSize: '2.2rem', marginBottom: '0.5rem' }}>🏃</div>
                <p style={{ color: md3.textMuted, fontSize: '0.95rem', margin: 0 }}>
                  Пока нет записей об активности. Добавь первую тренировку выше ☝️
                </p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '1rem' }}>
                {workoutLogs.map((log, index) => (
                  <div
                    key={log.id}
                    style={{
                      padding: '1.25rem',
                      background: index === 0 ? md3.primaryContainer : md3.bg,
                      borderRadius: '20px',
                      border: `1px solid ${index === 0 ? md3.primary : md3.border}`,
                      position: 'relative',
                    }}
                  >
                    {index === 0 && (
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
                        Последняя
                      </div>
                    )}

                    <div style={{ fontSize: '0.8rem', color: md3.textMuted, marginBottom: '0.6rem', fontWeight: 600 }}>
                      ⏱ {log.duration_minutes} мин
                    </div>

                    <div style={{ fontSize: '1.1rem', color: md3.textMain, fontWeight: 700, marginBottom: '0.5rem' }}>
                      {log.activity_type}
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        fontSize: '1rem',
                        fontWeight: 700,
                        color: '#d97706',
                      }}
                    >
                      🔥 {log.calories_burned} ккал
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteLog(log.id)}
                      style={{
                        marginTop: '1rem',
                        background: 'transparent',
                        color: md3.textMuted,
                        border: `1px solid ${md3.border}`,
                        padding: '0.45rem 0.8rem',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        fontSize: '0.8rem',
                        fontWeight: 500,
                        width: '100%',
                      }}
                    >
                      🗑️ Удалить
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'catalog' && (
        <div key="catalog" className="embody-workouts-card embody-anim-tab" style={cardStyle}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '1.5rem',
              flexWrap: 'wrap',
              gap: '1rem',
            }}
          >
            <h3 style={{ margin: 0, color: md3.textMain, fontSize: '1.35rem', fontWeight: 700 }}>
              📚 Каталог тренировок
            </h3>
            <button type="button" onClick={() => setShowAddModal(true)} style={{ ...primaryButtonStyle }}>
              + Добавить тренировку
            </button>
          </div>

          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
            {WORKOUT_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                style={{
                  padding: '0.45rem 1rem',
                  borderRadius: '20px',
                  border: `1px solid ${selectedCategory === cat ? md3.primary : md3.border}`,
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  background: selectedCategory === cat ? md3.primary : md3.surface,
                  color: selectedCategory === cat ? md3.onPrimary : md3.textMuted,
                  transition: 'all 0.2s',
                }}
              >
                {cat}
              </button>
            ))}
          </div>

          {filteredWorkouts.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '2.5rem 1.25rem',
                background: md3.bg,
                borderRadius: '16px',
              }}
            >
              <p style={{ color: md3.textMuted, fontSize: '0.95rem', margin: 0 }}>
                В этой категории пока ничего нет.
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '1.25rem' }}>
              {filteredWorkouts.map((workout) => {
                const isSaved = savedWorkoutIds.includes(workout.id);
                const isLiked = likedWorkoutIds.includes(workout.id);

                return (
                  <div
                    key={workout.id}
                    style={{
                      border: `1px solid ${md3.border}`,
                      borderRadius: '20px',
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column',
                      background: md3.surface,
                      boxShadow: '0 4px 12px rgba(0,0,0,0.02)',
                    }}
                  >
                    {workout.image_url ? (
                      <img
                        src={workout.image_url}
                        alt={workout.title}
                        style={{ width: '100%', height: '170px', objectFit: 'cover' }}
                      />
                    ) : (
                      <div
                        style={{
                          width: '100%',
                          height: '130px',
                          background: md3.bg,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '2.3rem',
                        }}
                      >
                        🏋️
                      </div>
                    )}

                    <div style={{ padding: '1.1rem', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                      <div>
                        <span
                          style={{
                            fontSize: '0.75rem',
                            background: md3.primaryContainer,
                            color: md3.primary,
                            padding: '0.25rem 0.7rem',
                            borderRadius: '12px',
                            fontWeight: 700,
                            display: 'inline-block',
                            marginBottom: '0.65rem',
                          }}
                        >
                          {workout.category}
                        </span>
                        <h4 style={{ margin: '0 0 0.75rem 0', color: md3.textMain, fontSize: '1.05rem', fontWeight: 700 }}>
                          {workout.title}
                        </h4>

                        {workout.youtube_url && (
                          <a
                            href={workout.youtube_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.4rem',
                              marginBottom: '1rem',
                              color: md3.primary,
                              fontSize: '0.85rem',
                              fontWeight: 600,
                              textDecoration: 'none',
                              background: md3.primaryContainer,
                              padding: '0.4rem 0.8rem',
                              borderRadius: '10px',
                            }}
                          >
                            ▶ Смотреть на YouTube
                          </a>
                        )}
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          borderTop: `1px solid ${md3.border}`,
                          paddingTop: '0.9rem',
                          gap: '0.5rem',
                          flexWrap: 'wrap',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleLike(workout.id)}
                          style={{
                            background: isLiked ? '#fee2e2' : md3.bg,
                            border: `1px solid ${md3.border}`,
                            padding: '0.5rem 0.85rem',
                            borderRadius: '10px',
                            fontSize: '0.85rem',
                            cursor: 'pointer',
                            fontWeight: 600,
                            color: isLiked ? '#b91c1c' : md3.textMain,
                          }}
                        >
                          {isLiked ? '❤️' : '🤍'} {isLiked ? 1 : 0}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleSave(workout.id)}
                          style={{
                            background: isSaved ? '#fef3c7' : md3.bg,
                            border: `1px solid ${md3.border}`,
                            padding: '0.5rem 0.85rem',
                            borderRadius: '10px',
                            fontSize: '0.85rem',
                            cursor: 'pointer',
                            fontWeight: 600,
                            color: isSaved ? '#d97706' : md3.textMain,
                          }}
                        >
                          {isSaved ? '★ В избранном' : '☆ Сохранить'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {showAddModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(30, 37, 30, 0.4)',
            zIndex: 60,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            backdropFilter: 'blur(4px)',
          }}
        >
          <div
            className="embody-workouts-modal"
            style={{
              background: md3.surface,
              padding: '2rem',
              borderRadius: '24px',
              width: '100%',
              maxWidth: '480px',
              boxShadow: '0 20px 40px rgba(0,0,0,0.1)',
              boxSizing: 'border-box',
            }}
          >
            <h3 style={{ margin: '0 0 0.5rem 0', color: md3.textMain, fontSize: '1.35rem', fontWeight: 700 }}>
              ➕ Новая тренировка
            </h3>
            <p style={{ fontSize: '0.85rem', color: md3.textMuted, marginBottom: '1.25rem' }}>
              Заполни поля и опубликуй её в каталоге
            </p>

            <form onSubmit={handleCreateWorkout} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={labelStyle}>Название</label>
                <input
                  type="text"
                  value={workoutTitle}
                  onChange={(e) => setWorkoutTitle(e.target.value)}
                  required
                  placeholder="Например: Утренняя йога"
                  style={inputStyle}
                />
              </div>

              <div className="embody-workouts-modal-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={labelStyle}>Категория</label>
                  <select
                    value={workoutCategory}
                    onChange={(e) => setWorkoutCategory(e.target.value)}
                    style={{ ...inputStyle, cursor: 'pointer' }}
                  >
                    <option value="Силовые">Силовые</option>
                    <option value="Кардио">Кардио</option>
                    <option value="Пилатес">Пилатес</option>
                    <option value="Йога">Йога</option>
                    <option value="Другое">Другое</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Фото (URL)</label>
                  <input
                    type="url"
                    value={workoutImageUrl}
                    onChange={(e) => setWorkoutImageUrl(e.target.value)}
                    placeholder="https://..."
                    style={inputStyle}
                  />
                </div>
              </div>

              <div>
                <label style={labelStyle}>Ссылка на YouTube</label>
                <input
                  type="url"
                  value={workoutYoutubeUrl}
                  onChange={(e) => setWorkoutYoutubeUrl(e.target.value)}
                  placeholder="https://youtube.com/watch?v=..."
                  style={inputStyle}
                />
              </div>

              {statusMsg && (
                <div
                  style={{
                    color: '#b91c1c',
                    fontSize: '0.85rem',
                    fontWeight: 500,
                    padding: '0.7rem',
                    background: '#fee2e2',
                    borderRadius: '10px',
                  }}
                >
                  {statusMsg}
                </div>
              )}

              <div style={{ display: 'flex', gap: '0.8rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  style={{
                    flex: 1,
                    padding: '0.8rem',
                    background: md3.bg,
                    color: md3.textMain,
                    border: 'none',
                    borderRadius: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    fontSize: '0.95rem',
                  }}
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    ...primaryButtonStyle,
                    flex: 1,
                    opacity: loading ? 0.7 : 1,
                  }}
                >
                  {loading ? 'Публикация...' : 'Опубликовать'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}