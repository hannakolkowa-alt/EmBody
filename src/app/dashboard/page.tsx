'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { md3 } from '@/components/ui/MD3Theme';

interface UserProfile {
  first_name: string | null;
  target_goal: 'loss' | 'maintenance' | 'gain' | string | null;
  daily_calories_target: number | null;
  daily_water_target_ml: number | null;
}

interface MeasurementRow {
  weight: number | string | null;
  body_fat_percentage: number | string | null;
  lean_mass_kg: number | string | null;
  recorded_at: string;
}

interface LatestMeasurement {
  weight: number | null;
  body_fat_percentage: number | null;
  lean_mass_kg: number | null;
  recorded_at: string;
}

const DEFAULT_WATER_GOAL_ML = 2500;
const DEFAULT_CALORIE_TARGET = 2000;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function toFiniteNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function getTodayUtcRange() {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');

  const todayStr = `${year}-${month}-${day}`;
  const startIso = `${todayStr}T00:00:00.000Z`;

  const nextDay = new Date(Date.UTC(year, now.getUTCMonth(), now.getUTCDate() + 1));
  const nextYear = nextDay.getUTCFullYear();
  const nextMonth = String(nextDay.getUTCMonth() + 1).padStart(2, '0');
  const nextDayNum = String(nextDay.getUTCDate()).padStart(2, '0');
  const endIso = `${nextYear}-${nextMonth}-${nextDayNum}T00:00:00.000Z`;

  return { startIso, endIso };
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
      const progress = clamp(elapsed / duration, 0, 1);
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

export default function DashboardPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const [consumedCalories, setConsumedCalories] = useState<number>(0);
  const [consumedProteins, setConsumedProteins] = useState<number>(0);
  const [consumedFats, setConsumedFats] = useState<number>(0);
  const [consumedCarbs, setConsumedCarbs] = useState<number>(0);

  const [waterConsumedMl, setWaterConsumedMl] = useState<number>(0);
  const [latestMeasurement, setLatestMeasurement] = useState<LatestMeasurement | null>(null);

  const resetDashboardState = useCallback(() => {
    setProfile(null);
    setConsumedCalories(0);
    setConsumedProteins(0);
    setConsumedFats(0);
    setConsumedCarbs(0);
    setWaterConsumedMl(0);
    setLatestMeasurement(null);
    setErrorMsg('');
  }, []);

  const loadDashboardData = useCallback(async (uid: string) => {
    setLoading(true);
    setErrorMsg('');

    try {
      const { startIso, endIso } = getTodayUtcRange();

      const [userRes, foodRes, waterRes, measRes] = await Promise.all([
        supabase
          .from('users')
          .select('first_name, target_goal, daily_calories_target, daily_water_target_ml')
          .eq('id', uid)
          .maybeSingle(),
        supabase
          .from('food_logs')
          .select('calories, proteins, fats, carbs')
          .eq('user_id', uid)
          .gte('consumed_at', startIso)
          .lt('consumed_at', endIso),
        supabase
          .from('water_logs')
          .select('amount_ml')
          .eq('user_id', uid)
          .gte('logged_at', startIso)
          .lt('logged_at', endIso),
        supabase
          .from('body_measurements')
          .select('weight, body_fat_percentage, lean_mass_kg, recorded_at')
          .eq('user_id', uid)
          .order('recorded_at', { ascending: false })
          .limit(10),
      ]);

      if (userRes.error) throw new Error(`Профиль: ${userRes.error.message}`);
      if (foodRes.error) throw new Error(`Питание: ${foodRes.error.message}`);
      if (waterRes.error) throw new Error(`Вода: ${waterRes.error.message}`);
      if (measRes.error) throw new Error(`Замеры: ${measRes.error.message}`);

      setProfile(userRes.data ?? null);

      const logs = foodRes.data ?? [];
      const cals = logs.reduce((sum, item) => sum + Math.max(0, Number(item.calories) || 0), 0);
      const prots = logs.reduce((sum, item) => sum + Math.max(0, Number(item.proteins) || 0), 0);
      const fats = logs.reduce((sum, item) => sum + Math.max(0, Number(item.fats) || 0), 0);
      const carbs = logs.reduce((sum, item) => sum + Math.max(0, Number(item.carbs) || 0), 0);

      setConsumedCalories(Math.round(cals));
      setConsumedProteins(Math.round(prots));
      setConsumedFats(Math.round(fats));
      setConsumedCarbs(Math.round(carbs));

      const waterLogs = waterRes.data ?? [];
      const totalWater = waterLogs.reduce((sum, item) => sum + Math.max(0, Number(item.amount_ml) || 0), 0);
      setWaterConsumedMl(Math.round(totalWater));

      const rows: MeasurementRow[] = measRes.data ?? [];
      if (rows.length === 0) {
        setLatestMeasurement(null);
      } else {
        const newest = rows[0];
        const newestWeight = toFiniteNumber(newest.weight);
        const newestFat = toFiniteNumber(newest.body_fat_percentage);
        const newestLean = toFiniteNumber(newest.lean_mass_kg);

        const fallbackFatRow = rows.find((r) => toFiniteNumber(r.body_fat_percentage) !== null);
        const fallbackLeanRow = rows.find((r) => toFiniteNumber(r.lean_mass_kg) !== null);
        const fallbackWeightRow = rows.find((r) => toFiniteNumber(r.weight) !== null);

        setLatestMeasurement({
          weight: newestWeight ?? toFiniteNumber(fallbackWeightRow?.weight),
          body_fat_percentage: newestFat ?? toFiniteNumber(fallbackFatRow?.body_fat_percentage),
          lean_mass_kg: newestLean ?? toFiniteNumber(fallbackLeanRow?.lean_mass_kg),
          recorded_at: newest.recorded_at,
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Не удалось загрузить данные дашборда';
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const savedId = localStorage.getItem('embody_user_id');
    resetDashboardState();

    if (savedId) {
      setUserId(savedId);
      loadDashboardData(savedId);
    } else {
      setUserId(null);
      setLoading(false);
    }
  }, [loadDashboardData, resetDashboardState]);

  const rawCalorieTarget = Number(profile?.daily_calories_target);
  const calorieTarget =
    Number.isFinite(rawCalorieTarget) && rawCalorieTarget >= 500
      ? rawCalorieTarget
      : DEFAULT_CALORIE_TARGET;

  const caloriePercent = clamp(Math.round((consumedCalories / calorieTarget) * 100), 0, 100);
  const remainingCalories = Math.max(0, calorieTarget - consumedCalories);

  const weightKg =
    latestMeasurement?.weight !== null &&
    latestMeasurement?.weight !== undefined &&
    Number.isFinite(Number(latestMeasurement.weight)) &&
    Number(latestMeasurement.weight) > 0
      ? Number(latestMeasurement.weight)
      : null;

  const dbBodyFat =
    latestMeasurement?.body_fat_percentage !== null &&
    latestMeasurement?.body_fat_percentage !== undefined &&
    Number.isFinite(Number(latestMeasurement.body_fat_percentage))
      ? clamp(Number(latestMeasurement.body_fat_percentage), 0, 100)
      : null;

  const dbLeanMassKg =
    latestMeasurement?.lean_mass_kg !== null &&
    latestMeasurement?.lean_mass_kg !== undefined &&
    Number.isFinite(Number(latestMeasurement.lean_mass_kg))
      ? Math.max(0, Number(latestMeasurement.lean_mass_kg))
      : null;

  const leanMassKg =
    dbLeanMassKg !== null
      ? Number(dbLeanMassKg.toFixed(1))
      : dbBodyFat !== null && weightKg !== null
        ? Number((weightKg * (1 - dbBodyFat / 100)).toFixed(1))
        : null;

  const bodyFatPercent =
    dbBodyFat !== null
      ? Number(dbBodyFat.toFixed(1))
      : leanMassKg !== null && weightKg !== null
        ? clamp(Math.round(((weightKg - leanMassKg) / weightKg) * 1000) / 10, 0, 100)
        : null;

  const leanMassPercent =
    leanMassKg !== null && weightKg !== null
      ? clamp(Math.round((leanMassKg / weightKg) * 1000) / 10, 0, 100)
      : bodyFatPercent !== null
        ? clamp(Math.round((100 - bodyFatPercent) * 10) / 10, 0, 100)
        : null;

  const hasCompositionData = leanMassKg !== null || bodyFatPercent !== null;

  const rawWaterGoal = Number(profile?.daily_water_target_ml);
  const waterGoalMl =
    Number.isFinite(rawWaterGoal) && rawWaterGoal >= 250 ? rawWaterGoal : DEFAULT_WATER_GOAL_ML;

  const safeWaterConsumed = Math.max(0, waterConsumedMl);
  const waterPercent = clamp(Math.round((safeWaterConsumed / waterGoalMl) * 100), 0, 100);
  const filledWaterBars = clamp(Math.round((waterPercent / 100) * 5), 0, 5);
  const waterLiters = (safeWaterConsumed / 1000).toFixed(1).replace('.', ',');
  const waterGoalLiters = (waterGoalMl / 1000).toFixed(1).replace('.', ',');

  const animatedCaloriePercent = useAnimatedNumber(caloriePercent, 700);
  const animatedLeanMassPercent = useAnimatedNumber(leanMassPercent ?? 0, 700);
  const animatedWaterPercent = useAnimatedNumber(waterPercent, 650);

  const goalLabel =
    profile?.target_goal === 'loss'
      ? 'Снижение веса'
      : profile?.target_goal === 'gain'
        ? 'Набор массы'
        : 'Поддержание формы';

  const goalActionText =
    profile?.target_goal === 'loss'
      ? 'похудения'
      : profile?.target_goal === 'gain'
        ? 'набора массы'
        : 'поддержания формы';

  const bentoCard: React.CSSProperties = {
    background: md3.surface,
    padding: '1.5rem',
    borderRadius: '28px',
    border: `1px solid ${md3.border}`,
    boxShadow: '0 12px 36px rgba(56, 102, 65, 0.06)',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden',
    minWidth: 0,
  };

  return (
    <div
      className="embody-dashboard-wrapper"
      style={{
        width: '100%',
        maxWidth: '100%',
        boxSizing: 'border-box',
        minHeight: '100vh',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '1rem',
          marginBottom: '2rem',
        }}
      >
        <div style={{ minWidth: 0 }}>
          <h1 style={{ margin: '0 0 0.5rem 0', fontSize: '2rem', color: md3.textMain, fontWeight: 700 }}>
            Привет, {profile?.first_name?.trim() || 'друг'}! 👋
          </h1>
          <p style={{ margin: 0, color: md3.textMuted, fontSize: '1rem', fontWeight: 500, lineHeight: 1.5 }}>
            Твоя цель:{' '}
            <span
              style={{
                color: md3.primary,
                background: md3.primaryContainer,
                padding: '0.2rem 0.6rem',
                borderRadius: '8px',
                marginLeft: '0.3rem',
                display: 'inline-block',
              }}
            >
              {goalLabel}
            </span>
          </p>
        </div>
      </div>

      {errorMsg && (
        <div
          style={{
            padding: '0.9rem 1.2rem',
            marginBottom: '1.5rem',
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

      {!loading && !userId && (
        <div
          style={{
            ...bentoCard,
            marginBottom: '1.5rem',
            textAlign: 'center',
            padding: '2rem',
          }}
        >
          <p style={{ margin: 0, color: md3.textMuted, fontSize: '1rem' }}>
            Сессия не найдена. Войди в аккаунт, чтобы увидеть свои данные.
          </p>
        </div>
      )}

      <div className="embody-bento-grid">
        <div
          className="embody-span-8"
          style={{
            ...bentoCard,
            background: `linear-gradient(135deg, ${md3.surface} 0%, ${md3.primaryContainer} 150%)`,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              width: '100%',
              flexWrap: 'wrap',
              gap: '1.5rem',
            }}
          >
            <div style={{ minWidth: 0, flex: '1 1 220px' }}>
              <h3 style={{ margin: '0 0 0.5rem 0', color: md3.textMain, fontSize: '1.4rem', fontWeight: 700 }}>
                🎯 Дневной калораж
              </h3>
              <p style={{ margin: 0, color: md3.textMuted, fontSize: '0.95rem', maxWidth: '300px' }}>
                Отслеживай потребление, чтобы достичь цели <strong>{goalActionText}</strong> (норма: {calorieTarget} ккал).
              </p>

              <div style={{ marginTop: '1.5rem', display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: '0.85rem', color: md3.textMuted, marginBottom: '0.2rem' }}>Съедено</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 'bold', color: md3.textMain }}>
                    {consumedCalories} <span style={{ fontSize: '0.95rem', color: md3.textMuted }}>ккал</span>
                  </div>
                </div>
                <div style={{ width: '1px', background: md3.border }} />
                <div>
                  <div style={{ fontSize: '0.85rem', color: md3.textMuted, marginBottom: '0.2rem' }}>Осталось</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 'bold', color: md3.primary }}>
                    {remainingCalories} <span style={{ fontSize: '0.95rem', color: md3.textMuted }}>ккал</span>
                  </div>
                </div>
              </div>
            </div>

            <div
              className="embody-calorie-ring"
              style={{
                borderRadius: '50%',
                background: `conic-gradient(${md3.primary} ${animatedCaloriePercent * 3.6}deg, ${md3.surfaceVariant} 0deg)`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 15px 35px rgba(56, 102, 65, 0.15)',
                flexShrink: 0,
              }}
            >
              <div
                className="embody-calorie-ring-inner"
                style={{
                  background: md3.surface,
                  borderRadius: '50%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: 'inset 0 4px 10px rgba(0,0,0,0.05)',
                }}
              >
                <span style={{ fontSize: '2.2rem', fontWeight: '800', color: md3.textMain }}>
                  {animatedCaloriePercent}%
                </span>
                <span style={{ fontSize: '0.85rem', color: md3.textMuted, fontWeight: 500 }}>выполнено</span>
              </div>
            </div>
          </div>
        </div>

        <div className="embody-span-4" style={bentoCard}>
          <h3 style={{ margin: '0 0 1rem 0', color: md3.textMain, fontSize: '1.2rem', fontWeight: 700 }}>
            ⚖️ Состав тела
          </h3>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '1.5rem',
              flex: 1,
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                width: '160px',
                height: '160px',
                borderRadius: '50%',
                background: hasCompositionData
                  ? `conic-gradient(${md3.primary} ${animatedLeanMassPercent * 3.6}deg, #d97706 0deg)`
                  : md3.surfaceVariant,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 10px 25px rgba(217, 119, 6, 0.15)',
              }}
            >
              <div
                style={{
                  width: '130px',
                  height: '130px',
                  background: md3.surface,
                  borderRadius: '50%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: 'inset 0 4px 10px rgba(0,0,0,0.05)',
                }}
              >
                <span style={{ fontSize: '1.8rem', fontWeight: '800', color: md3.textMain }}>
                  {weightKg !== null ? weightKg : '—'}
                </span>
                <span style={{ fontSize: '0.85rem', color: md3.textMuted }}>кг</span>
              </div>
            </div>

            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: md3.bg,
                  padding: '0.8rem 1rem',
                  borderRadius: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: md3.primary }} />
                  <span style={{ fontSize: '0.9rem', color: md3.textMuted }}>Сухая масса</span>
                </div>
                <strong style={{ color: md3.textMain }}>
                  {leanMassKg !== null
                    ? `${leanMassKg} кг${leanMassPercent !== null ? ` (${leanMassPercent}%)` : ''}`
                    : '—'}
                </strong>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: md3.bg,
                  padding: '0.8rem 1rem',
                  borderRadius: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#d97706' }} />
                  <span style={{ fontSize: '0.9rem', color: md3.textMuted }}>Жир</span>
                </div>
                <strong style={{ color: md3.textMain }}>
                  {bodyFatPercent !== null ? `${bodyFatPercent}%` : '—'}
                </strong>
              </div>
            </div>
          </div>
        </div>

        <div className="embody-span-6" style={bentoCard}>
          <h3 style={{ margin: '0 0 1.5rem 0', color: md3.textMain, fontSize: '1.2rem', fontWeight: 700 }}>
            🥑 Норма БЖУ
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontWeight: 600 }}>
                <span style={{ color: md3.textMain }}>Белки</span>
                <span style={{ color: md3.primary }}>{consumedProteins} / 120 г</span>
              </div>
              <div style={{ width: '100%', height: '12px', background: md3.surfaceVariant, borderRadius: '6px', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${clamp((consumedProteins / 120) * 100, 0, 100)}%`,
                    height: '100%',
                    background: md3.primary,
                    borderRadius: '6px',
                  }}
                />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontWeight: 600 }}>
                <span style={{ color: md3.textMain }}>Жиры</span>
                <span style={{ color: '#d97706' }}>{consumedFats} / 70 г</span>
              </div>
              <div style={{ width: '100%', height: '12px', background: md3.surfaceVariant, borderRadius: '6px', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${clamp((consumedFats / 70) * 100, 0, 100)}%`,
                    height: '100%',
                    background: '#d97706',
                    borderRadius: '6px',
                  }}
                />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontWeight: 600 }}>
                <span style={{ color: md3.textMain }}>Углеводы</span>
                <span style={{ color: '#4d7c0f' }}>{consumedCarbs} / 250 г</span>
              </div>
              <div style={{ width: '100%', height: '12px', background: md3.surfaceVariant, borderRadius: '6px', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${clamp((consumedCarbs / 250) * 100, 0, 100)}%`,
                    height: '100%',
                    background: '#4d7c0f',
                    borderRadius: '6px',
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="embody-span-6" style={bentoCard}>
          <div>
            <h4 style={{ margin: '0 0 0.4rem 0', fontSize: '1.2rem', color: md3.textMain, fontWeight: 700 }}>
              💧 Водный баланс
            </h4>
            <p style={{ margin: 0, fontSize: '0.9rem', color: md3.textMuted }}>
              Выпито {waterLiters} л из {waterGoalLiters} л ({safeWaterConsumed} из {waterGoalMl} мл)
            </p>
          </div>

          <div style={{ marginTop: '1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '1.4rem', fontWeight: 800, color: '#2563eb' }}>{animatedWaterPercent}%</span>
            <div style={{ display: 'flex', gap: '6px', flexShrink: 0, alignItems: 'flex-end', height: '36px' }}>
              {[1, 2, 3, 4, 5].map((i) => {
                const active = i <= filledWaterBars;
                return (
                  <div
                    key={i}
                    style={{
                      width: '14px',
                      height: '36px',
                      borderRadius: '6px',
                      background: active ? '#3b82f6' : md3.surfaceVariant,
                      transform: active ? 'scaleY(1)' : 'scaleY(0.75)',
                      transformOrigin: 'bottom',
                      transition: `background-color 0.35s ease ${i * 0.05}s, transform 0.35s cubic-bezier(0.2, 0, 0, 1) ${i * 0.05}s`,
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>

        <div className="embody-span-12" style={bentoCard}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.8rem', marginBottom: '1.5rem' }}>
            <h3 style={{ margin: 0, color: md3.textMain, fontSize: '1.3rem', fontWeight: 700 }}>📈 История замеров</h3>
            <span style={{ fontSize: '0.85rem', color: md3.textMuted, background: md3.surfaceVariant, padding: '0.4rem 0.8rem', borderRadius: '8px' }}>
              Рекомендуется раз в 1–2 недели
            </span>
          </div>

          <div style={{ background: md3.bg, textAlign: 'center', padding: '2.5rem 1.2rem', borderRadius: '16px' }}>
            <p style={{ color: md3.textMuted, fontSize: '0.95rem', margin: 0 }}>
              {latestMeasurement
                ? `Последний замер зафиксирован ${latestMeasurement.recorded_at} (подробная история в разработке)`
                : 'История замеров пока недоступна (в разработке)'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}