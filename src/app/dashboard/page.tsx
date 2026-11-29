'use client';

import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { md3 } from '@/components/ui/MD3Theme';

interface UserProfile {
  first_name: string;
  target_goal: string;
  daily_calories_target: number;
}

interface LatestMeasurement {
  weight: number;
  body_fat_percentage: number;
  lean_mass_kg: number;
  recorded_at: string;
}

const WATER_GOAL_ML = 2500;

function useAnimatedNumber(target: number, duration = 650) {
  const [value, setValue] = useState(0);
  const currentRef = useRef(0);

  useEffect(() => {
    const start = performance.now();
    const initial = currentRef.current;
    const diff = target - initial;

    if (diff === 0) return;

    let frameId: number;

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / duration);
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

  const [consumedCalories, setConsumedCalories] = useState<number>(0);
  const [consumedProteins, setConsumedProteins] = useState<number>(0);
  const [consumedFats, setConsumedFats] = useState<number>(0);
  const [consumedCarbs, setConsumedCarbs] = useState<number>(0);

  const [waterConsumedMl, setWaterConsumedMl] = useState<number>(0);
  const [latestMeasurement, setLatestMeasurement] = useState<LatestMeasurement | null>(null);

  useEffect(() => {
    const savedId = localStorage.getItem('embody_user_id');
    if (savedId) {
      setUserId(savedId);
      loadDashboardData(savedId);
    }
  }, []);

  const loadDashboardData = async (uid: string) => {
    const { data: userData } = await supabase
      .from('users')
      .select('first_name, target_goal, daily_calories_target')
      .eq('id', uid)
      .single();

    if (userData) setProfile(userData);

    const today = new Date().toISOString().split('T')[0];

    const { data: logs } = await supabase
      .from('food_logs')
      .select('calories, proteins, fats, carbs')
      .eq('user_id', uid)
      .gte('consumed_at', `${today}T00:00:00`)
      .lte('consumed_at', `${today}T23:59:59`);

    if (logs && logs.length > 0) {
      const cals = logs.reduce((sum, item) => sum + item.calories, 0);
      const prots = logs.reduce((sum, item) => sum + Number(item.proteins), 0);
      const fats = logs.reduce((sum, item) => sum + Number(item.fats), 0);
      const carbs = logs.reduce((sum, item) => sum + Number(item.carbs), 0);

      setConsumedCalories(cals);
      setConsumedProteins(Math.round(prots));
      setConsumedFats(Math.round(fats));
      setConsumedCarbs(Math.round(carbs));
    }

    const { data: waterLogs } = await supabase
      .from('water_logs')
      .select('amount_ml')
      .eq('user_id', uid)
      .gte('logged_at', `${today}T00:00:00`)
      .lte('logged_at', `${today}T23:59:59`);

    if (waterLogs) {
      const totalWater = waterLogs.reduce((sum, item) => sum + Number(item.amount_ml || 0), 0);
      setWaterConsumedMl(totalWater);
    }

    const { data: measurements } = await supabase
      .from('body_measurements')
      .select('*')
      .eq('user_id', uid)
      .order('recorded_at', { ascending: false })
      .limit(1);

    if (measurements && measurements.length > 0) {
      setLatestMeasurement(measurements[0]);
    }
  };

  const calorieTarget = profile?.daily_calories_target || 2000;
  const caloriePercent = Math.min(100, Math.round((consumedCalories / calorieTarget) * 100));

  const bodyFat = latestMeasurement?.body_fat_percentage || 20;
  const leanMassPercent = Math.max(0, 100 - bodyFat);

  const waterPercent = Math.min(100, Math.round((waterConsumedMl / WATER_GOAL_ML) * 100));
  const filledWaterBars = Math.round((waterPercent / 100) * 5);
  const waterLiters = (waterConsumedMl / 1000).toFixed(1).replace('.', ',');
  const waterGoalLiters = (WATER_GOAL_ML / 1000).toFixed(1).replace('.', ',');

  const animatedCaloriePercent = useAnimatedNumber(caloriePercent, 700);
  const animatedLeanMassPercent = useAnimatedNumber(leanMassPercent, 700);
  const animatedWaterPercent = useAnimatedNumber(waterPercent, 650);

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
      {/* ШАПКА */}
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
            Привет, {profile?.first_name || 'друг'}! 👋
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
              {profile?.target_goal === 'loss'
                ? 'Снижение веса'
                : profile?.target_goal === 'gain'
                  ? 'Набор массы'
                  : 'Поддержание формы'}
            </span>
          </p>
        </div>
      </div>

      {/* BENTO GRID */}
      <div className="embody-bento-grid">
        {/* 1. ГЛАВНАЯ КАРТОЧКА: Калории */}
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
              <p style={{ margin: 0, color: md3.textMuted, fontSize: '0.95rem', maxWidth: '280px' }}>
                Отслеживай потребление, чтобы достичь цели{' '}
                <strong>{profile?.target_goal === 'loss' ? 'похудения' : 'набора'}</strong>.
              </p>

              <div style={{ marginTop: '1.5rem', display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: '0.85rem', color: md3.textMuted, marginBottom: '0.2rem' }}>Съедено</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 'bold', color: md3.textMain }}>
                    {consumedCalories} <span style={{ fontSize: '0.95rem', color: md3.textMuted }}>ккал</span>
                  </div>
                </div>
                <div style={{ width: '1px', background: md3.border }}></div>
                <div>
                  <div style={{ fontSize: '0.85rem', color: md3.textMuted, marginBottom: '0.2rem' }}>Осталось</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 'bold', color: md3.primary }}>
                    {Math.max(0, calorieTarget - consumedCalories)}{' '}
                    <span style={{ fontSize: '0.95rem', color: md3.textMuted }}>ккал</span>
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

        {/* 2. СОСТАВ ТЕЛА */}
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
                background: `conic-gradient(${md3.primary} ${animatedLeanMassPercent * 3.6}deg, #d97706 0deg)`,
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
                  {latestMeasurement?.weight ?? '—'}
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
                <strong style={{ color: md3.textMain }}>~{leanMassPercent}%</strong>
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
                <strong style={{ color: md3.textMain }}>~{bodyFat}%</strong>
              </div>
            </div>
          </div>
        </div>

        {/* 3. БЖУ */}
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
                    width: `${Math.min(100, (consumedProteins / 120) * 100)}%`,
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
                    width: `${Math.min(100, (consumedFats / 70) * 100)}%`,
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
                    width: `${Math.min(100, (consumedCarbs / 250) * 100)}%`,
                    height: '100%',
                    background: '#4d7c0f',
                    borderRadius: '6px',
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* 4. ВОДНЫЙ БАЛАНС */}
        <div className="embody-span-6" style={bentoCard}>
          <div>
            <h4 style={{ margin: '0 0 0.4rem 0', fontSize: '1.2rem', color: md3.textMain, fontWeight: 700 }}>
              💧 Водный баланс
            </h4>
            <p style={{ margin: 0, fontSize: '0.9rem', color: md3.textMuted }}>
              Выпито {waterLiters} л из {waterGoalLiters} л ({waterConsumedMl} из {WATER_GOAL_ML} мл)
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

        {/* 5. ИСТОРИЯ ЗАМЕРОВ */}
        <div className="embody-span-12" style={bentoCard}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.8rem', marginBottom: '1.5rem' }}>
            <h3 style={{ margin: 0, color: md3.textMain, fontSize: '1.3rem', fontWeight: 700 }}>📈 История замеров</h3>
            <span style={{ fontSize: '0.85rem', color: md3.textMuted, background: md3.surfaceVariant, padding: '0.4rem 0.8rem', borderRadius: '8px' }}>
              Рекомендуется раз в 1–2 недели
            </span>
          </div>

          <div style={{ background: md3.bg, textAlign: 'center', padding: '2.5rem 1.2rem', borderRadius: '16px' }}>
            <p style={{ color: md3.textMuted, fontSize: '0.95rem', margin: 0 }}>
              История замеров пока недоступна (в разработке)
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
