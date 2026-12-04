'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import { md3 } from '@/components/ui/MD3Theme';

const USERNAME_REGEX = /^[A-Za-z0-9._]+$/;
const PASSWORD_REGEX = /^[A-Za-z0-9.]{6,}$/;

export default function HomePage() {
  const router = useRouter();

  const [step, setStep] = useState<number>(1);
  const [isLoginTab, setIsLoginTab] = useState<boolean>(true);
  const [checkingAuth, setCheckingAuth] = useState<boolean>(true);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<'female' | 'male'>('female');

  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');

  const [neck, setNeck] = useState('');
  const [shoulders, setShoulders] = useState('');
  const [chest, setChest] = useState('');
  const [waist, setWaist] = useState('');
  const [hips, setHips] = useState('');

  const [goal, setGoal] = useState<'loss' | 'maintenance' | 'gain'>('maintenance');
  const [tourSlide, setTourSlide] = useState(1);

  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const [calculatedBmr, setCalculatedBmr] = useState(0);
  const [calculatedBodyFat, setCalculatedBodyFat] = useState(0);
  const [calculatedLeanMass, setCalculatedLeanMass] = useState(0);
  const [bodyType, setBodyType] = useState('');

  useEffect(() => {
    const savedUserId = localStorage.getItem('embody_user_id');
    if (savedUserId) {
      router.push('/dashboard');
    } else {
      setCheckingAuth(false);
    }
  }, [router]);

  if (checkingAuth) {
    return (
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          height: '100vh',
          background: md3.bg,
        }}
      >
        <p style={{ color: md3.primary, fontWeight: 600 }}>Загрузка EmBody...</p>
      </div>
    );
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    const cleanUsername = username.trim();
    if (!cleanUsername || !password) {
      setMessage('Введите логин и пароль.');
      setLoading(false);
      return;
    }

    localStorage.removeItem('embody_user_id');

    const { data, error } = await supabase
      .from('users')
      .select('id, username')
      .eq('username', cleanUsername)
      .eq('password', password)
      .maybeSingle();

    if (error) {
      setMessage(`Ошибка входа: ${error.message}`);
      setLoading(false);
      return;
    }

    if (!data) {
      setMessage('Неверный логин или пароль!');
      setLoading(false);
      return;
    }

    localStorage.setItem('embody_user_id', data.id);
    setUserId(data.id);
    router.push('/dashboard');
  };

  const handleRegisterStart = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');

    const cleanUsername = username.trim();
    const cleanFirstName = firstName.trim();
    const cleanLastName = lastName.trim();
    const numAge = Number(age);

    if (!USERNAME_REGEX.test(cleanUsername)) {
      setMessage('Логин может содержать только английские буквы, цифры, точку и подчёркивание.');
      return;
    }

    if (password.length < 6) {
      setMessage('Пароль должен содержать минимум 6 символов.');
      return;
    }

    if (!PASSWORD_REGEX.test(password)) {
      setMessage('Пароль может содержать только английские буквы, цифры и точки.');
      return;
    }

    if (password !== confirmPassword) {
      setMessage('Пароли не совпадают!');
      return;
    }

    if (!Number.isFinite(numAge) || numAge < 10 || numAge > 120) {
      setMessage('Укажите корректный возраст (от 10 до 120 лет).');
      return;
    }

    setLoading(true);
    localStorage.removeItem('embody_user_id');

    const { data: existingUser, error: checkErr } = await supabase
      .from('users')
      .select('id')
      .eq('username', cleanUsername)
      .maybeSingle();

    if (checkErr) {
      setMessage(`Ошибка проверки логина: ${checkErr.message}`);
      setLoading(false);
      return;
    }

    if (existingUser) {
      setMessage('Этот логин уже занят. Придумайте другой!');
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('users')
      .insert([
        {
          username: cleanUsername,
          password,
          first_name: cleanFirstName,
          last_name: cleanLastName || null,
          age: Math.round(numAge),
          gender,
        },
      ])
      .select('id')
      .single();

    if (error || !data) {
      setMessage(`Ошибка регистрации: ${error?.message || 'не удалось создать профиль'}`);
      setLoading(false);
      return;
    }

    setUserId(data.id);
    localStorage.setItem('embody_user_id', data.id);
    setLoading(false);
    setStep(2);
  };

  const handleSaveAnthropometry = (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setStep(3);
  };

  const handleSaveWeightAndCalculate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');

    const w = Number(weight);
    const h = Number(height);
    const a = Number(age) || 25;
    const n = Number(neck) > 0 ? Number(neck) : 35;
    const sh = Number(shoulders) > 0 ? Number(shoulders) : 0;
    const ch = Number(chest) > 0 ? Number(chest) : 0;
    const wst = Number(waist) > 0 ? Number(waist) : 75;
    const hp = Number(hips) > 0 ? Number(hips) : 95;

    if (!Number.isFinite(w) || w < 25 || w > 350) {
      setMessage('Укажите корректный вес (от 25 до 350 кг).');
      return;
    }

    if (!Number.isFinite(h) || h < 100 || h > 250) {
      setMessage('Укажите корректный рост (от 100 до 250 см).');
      return;
    }

    const currentUserId = userId || localStorage.getItem('embody_user_id');
    if (!currentUserId) {
      setMessage('Не найден идентификатор аккаунта. Попробуйте войти заново.');
      return;
    }

    setLoading(true);

    let fat = 20;
    if (gender === 'female') {
      const denomArg = wst + hp - n;
      if (denomArg > 0 && h > 0) {
        const rawFat =
          495 / (1.29579 - 0.35004 * Math.log10(denomArg) + 0.221 * Math.log10(h)) - 450;
        if (Number.isFinite(rawFat)) {
          fat = Math.max(5, Math.min(50, Number(rawFat.toFixed(1))));
        }
      }
    } else {
      const denomArg = wst - n;
      if (denomArg > 0 && h > 0) {
        const rawFat =
          495 / (1.0324 - 0.19077 * Math.log10(denomArg) + 0.15456 * Math.log10(h)) - 450;
        if (Number.isFinite(rawFat)) {
          fat = Math.max(5, Math.min(50, Number(rawFat.toFixed(1))));
        }
      }
    }

    const lean = Number((w * (1 - fat / 100)).toFixed(1));

    let bmr = 10 * w + 6.25 * h - 5 * a;
    bmr = gender === 'female' ? bmr - 161 : bmr + 5;
    bmr = Math.max(800, Math.round(bmr));

    let type = 'Сбалансированный';
    if (gender === 'female') {
      if (hp - wst > 20) type = 'Песочные часы ⏳';
      else if (wst >= hp - 5) type = 'Прямоугольник / Яблоко 🍏';
      else type = 'Груша 🍐';
    } else {
      type =
        sh > wst + 10
          ? 'Атлетический (V-образный) 🔺'
          : 'Прямоугольник 🟦';
    }

    const { error: userUpdateErr } = await supabase
      .from('users')
      .update({ height: h })
      .eq('id', currentUserId);

    if (userUpdateErr) {
      setMessage(`Ошибка сохранения роста: ${userUpdateErr.message}`);
      setLoading(false);
      return;
    }

    const today = new Date().toISOString().split('T')[0];
    const { error: measInsertErr } = await supabase.from('body_measurements').insert([
      {
        user_id: currentUserId,
        weight: w,
        neck_cm: n,
        shoulders_cm: sh || null,
        chest_cm: ch || null,
        waist_cm: wst,
        hips_cm: hp,
        body_fat_percentage: fat,
        lean_mass_kg: lean,
        body_type: type,
        recorded_at: today,
      },
    ]);

    if (measInsertErr) {
      setMessage(`Ошибка сохранения замеров: ${measInsertErr.message}`);
      setLoading(false);
      return;
    }

    setCalculatedBodyFat(fat);
    setCalculatedLeanMass(lean);
    setCalculatedBmr(bmr);
    setBodyType(type);

    setLoading(false);
    setStep(4);
  };

  const handleSaveGoal = async () => {
    setMessage('');
    setLoading(true);

    const baseCalories = calculatedBmr > 0 ? calculatedBmr * 1.2 : 2000;
    let targetCalories = baseCalories;
    if (goal === 'loss') targetCalories -= 400;
    if (goal === 'gain') targetCalories += 400;
    targetCalories = Math.max(1200, Math.round(targetCalories));

    const currentUserId = userId || localStorage.getItem('embody_user_id');
    if (currentUserId) {
      const { error } = await supabase
        .from('users')
        .update({
          target_goal: goal,
          daily_calories_target: targetCalories,
        })
        .eq('id', currentUserId);

      if (error) {
        setMessage(`Ошибка сохранения цели: ${error.message}`);
        setLoading(false);
        return;
      }
    }

    setLoading(false);
    setStep(6);
  };

  // --- СТИЛИ MD3 ---
  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '0.9rem 1rem',
    borderRadius: '12px',
    border: `1px solid ${md3.border}`,
    background: md3.bg,
    color: md3.textMain,
    fontSize: '0.95rem',
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'border-color 0.2s',
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    marginBottom: '0.4rem',
    fontSize: '0.85rem',
    fontWeight: 600,
    color: md3.textMuted,
  };

  const primaryButtonStyle: React.CSSProperties = {
    padding: '0.9rem',
    backgroundColor: md3.primary,
    color: md3.onPrimary,
    border: 'none',
    borderRadius: '12px',
    fontWeight: 600,
    fontSize: '1rem',
    cursor: 'pointer',
    marginTop: '1rem',
    transition: 'opacity 0.2s',
  };

  const cardStyle: React.CSSProperties = {
    background: md3.surface,
    padding: '2.5rem',
    borderRadius: '32px',
    boxShadow: '0 20px 40px rgba(56, 102, 65, 0.08)',
    border: `1px solid ${md3.border}`,
    width: '100%',
    maxWidth: '480px',
  };

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: md3.bg,
        padding: '2rem 1rem',
      }}
    >
      <div style={cardStyle}>
        
        {/* STEP 1: AUTH */}
        {step === 1 && (
          <div>
            <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
              <h1 style={{ fontSize: '2.2rem', color: md3.primary, fontWeight: 800, marginBottom: '0.5rem', letterSpacing: '-0.03em' }}>
                EmBody 🌱
              </h1>
              <p style={{ color: md3.textMuted, fontSize: '0.95rem' }}>
                Твой персональный путеводитель по здоровью
              </p>
            </div>

            {/* Сегментированный переключатель (MD3 Segmented Button) */}
            <div style={{ 
              display: 'flex', 
              background: md3.bg, 
              padding: '4px', 
              borderRadius: '16px', 
              marginBottom: '2rem',
              border: `1px solid ${md3.border}`
            }}>
              <button
                type="button"
                onClick={() => { setIsLoginTab(true); setMessage(''); }}
                style={{
                  flex: 1,
                  padding: '0.7rem',
                  borderRadius: '12px',
                  border: 'none',
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontSize: '0.95rem',
                  background: isLoginTab ? md3.surface : 'transparent',
                  color: isLoginTab ? md3.primary : md3.textMuted,
                  boxShadow: isLoginTab ? '0 2px 8px rgba(0,0,0,0.05)' : 'none',
                  transition: 'all 0.2s',
                }}
              >
                Вход
              </button>
              <button
                type="button"
                onClick={() => { setIsLoginTab(false); setMessage(''); }}
                style={{
                  flex: 1,
                  padding: '0.7rem',
                  borderRadius: '12px',
                  border: 'none',
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontSize: '0.95rem',
                  background: !isLoginTab ? md3.surface : 'transparent',
                  color: !isLoginTab ? md3.primary : md3.textMuted,
                  boxShadow: !isLoginTab ? '0 2px 8px rgba(0,0,0,0.05)' : 'none',
                  transition: 'all 0.2s',
                }}
              >
                Регистрация
              </button>
            </div>

            {message && (
              <div style={{ padding: '0.8rem 1rem', marginBottom: '1.5rem', borderRadius: '12px', backgroundColor: '#fee2e2', color: '#b91c1c', fontSize: '0.85rem', fontWeight: 500 }}>
                {message}
              </div>
            )}

            {isLoginTab ? (
              <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
                <div>
                  <label style={labelStyle}>Логин</label>
                  <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} required placeholder="anna_fit" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Пароль</label>
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="••••••••" style={inputStyle} />
                </div>
                <button type="submit" disabled={loading} style={{ ...primaryButtonStyle, opacity: loading ? 0.7 : 1 }}>
                  {loading ? 'Вход...' : 'Войти в аккаунт'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegisterStart} style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
                <div style={{ display: 'flex', gap: '1rem' }}>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>Имя</label>
                    <input type="text" value={firstName} onChange={(e) => setFirstName(e.target.value)} required placeholder="Имя" style={inputStyle} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>Фамилия</label>
                    <input type="text" value={lastName} onChange={(e) => setLastName(e.target.value)} required placeholder="Фамилия" style={inputStyle} />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '1rem' }}>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>Возраст</label>
                    <input type="number" min={10} max={120} value={age} onChange={(e) => setAge(e.target.value)} required placeholder="21" style={inputStyle} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>Пол</label>
                    <select value={gender} onChange={(e) => setGender(e.target.value as 'female' | 'male')} style={{ ...inputStyle, cursor: 'pointer' }}>
                      <option value="female">Женский</option>
                      <option value="male">Мужской</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label style={labelStyle}>Логин (англ. символы)</label>
                  <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} required pattern="[A-Za-z0-9._]+" title="Только английские буквы, цифры, точка и подчёркивание" placeholder="user_login" style={inputStyle} />
                </div>

                <div style={{ display: 'flex', gap: '1rem' }}>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>Пароль (от 6 симв.)</label>
                    <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} pattern="[A-Za-z0-9.]+" placeholder="••••••" style={inputStyle} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>Повтор пароля</label>
                    <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={6} pattern="[A-Za-z0-9.]+" placeholder="••••••" style={inputStyle} />
                  </div>
                </div>

                <button type="submit" disabled={loading} style={{ ...primaryButtonStyle, opacity: loading ? 0.7 : 1 }}>
                  {loading ? 'Создание...' : 'Зарегистрироваться ➡️'}
                </button>
              </form>
            )}
          </div>
        )}

        {/* STEP 2: ANTHROPOMETRY */}
        {step === 2 && (
          <form onSubmit={handleSaveAnthropometry} style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
            <div style={{ textAlign: 'center', marginBottom: '0.5rem' }}>
              <h2 style={{ fontSize: '1.6rem', color: md3.textMain, fontWeight: 700 }}>Привет, {firstName}! 👋</h2>
              <p style={{ color: md3.textMuted, fontSize: '0.9rem', marginTop: '0.5rem', lineHeight: 1.4 }}>
                Укажите ваши основные обхваты в сантиметрах, чтобы определить тип фигуры.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div style={{ gridColumn: 'span 2' }}>
                <label style={labelStyle}>Обхват шеи (см)</label>
                <input type="number" step="0.1" min="15" max="80" value={neck} onChange={(e) => setNeck(e.target.value)} required placeholder="33" style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Обхват плеч (см)</label>
                <input type="number" step="0.1" min="40" max="200" value={shoulders} onChange={(e) => setShoulders(e.target.value)} required placeholder="105" style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Обхват груди (см)</label>
                <input type="number" step="0.1" min="40" max="200" value={chest} onChange={(e) => setChest(e.target.value)} required placeholder="90" style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Обхват талии (см)</label>
                <input type="number" step="0.1" min="30" max="200" value={waist} onChange={(e) => setWaist(e.target.value)} required placeholder="70" style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Обхват бедер (см)</label>
                <input type="number" step="0.1" min="40" max="220" value={hips} onChange={(e) => setHips(e.target.value)} required placeholder="96" style={inputStyle} />
              </div>
            </div>

            <button type="submit" style={primaryButtonStyle}>
              Далее ➡️
            </button>
          </form>
        )}

        {/* STEP 3: WEIGHT & HEIGHT */}
        {step === 3 && (
          <form onSubmit={handleSaveWeightAndCalculate} style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
            <div style={{ textAlign: 'center', marginBottom: '0.5rem' }}>
              <h2 style={{ fontSize: '1.6rem', color: md3.textMain, fontWeight: 700 }}>Антропометрия ⚖️</h2>
              <p style={{ color: md3.textMuted, fontSize: '0.9rem', marginTop: '0.5rem', lineHeight: 1.4 }}>
                Осталось указать рост и текущий вес для расчета биометрии.
              </p>
            </div>

            {message && (
              <div style={{ padding: '0.8rem 1rem', borderRadius: '12px', backgroundColor: '#fee2e2', color: '#b91c1c', fontSize: '0.85rem', fontWeight: 500 }}>
                {message}
              </div>
            )}

            <div>
              <label style={labelStyle}>Рост (см)</label>
              <input type="number" step="0.1" min="100" max="250" value={height} onChange={(e) => setHeight(e.target.value)} required placeholder="170" style={inputStyle} />
            </div>

            <div>
              <label style={labelStyle}>Текущий вес (кг)</label>
              <input type="number" step="0.1" min="25" max="350" value={weight} onChange={(e) => setWeight(e.target.value)} required placeholder="62.5" style={inputStyle} />
            </div>

            <button type="submit" disabled={loading} style={{ ...primaryButtonStyle, opacity: loading ? 0.7 : 1 }}>
              {loading ? 'Считаем...' : 'Рассчитать показатели ✨'}
            </button>
          </form>
        )}

        {/* STEP 4: CALCULATIONS RESULT */}
        {step === 4 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div style={{ textAlign: 'center' }}>
              <h2 style={{ fontSize: '1.6rem', color: md3.textMain, fontWeight: 700 }}>Ваши расчеты 📊</h2>
              <p style={{ color: md3.textMuted, fontSize: '0.9rem', marginTop: '0.5rem' }}>
                На основе ваших данных мы получили следующие результаты:
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div style={{ background: md3.bg, padding: '1.2rem', borderRadius: '16px', textAlign: 'center', border: `1px solid ${md3.border}` }}>
                <div style={{ fontSize: '0.8rem', color: md3.textMuted, marginBottom: '0.3rem' }}>Тип фигуры</div>
                <div style={{ fontSize: '1rem', fontWeight: 700, color: md3.primary }}>{bodyType}</div>
              </div>
              <div style={{ background: md3.bg, padding: '1.2rem', borderRadius: '16px', textAlign: 'center', border: `1px solid ${md3.border}` }}>
                <div style={{ fontSize: '0.8rem', color: md3.textMuted, marginBottom: '0.3rem' }}>Процент жира</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 700, color: md3.textMain }}>{calculatedBodyFat}%</div>
              </div>
              <div style={{ background: md3.bg, padding: '1.2rem', borderRadius: '16px', textAlign: 'center', border: `1px solid ${md3.border}` }}>
                <div style={{ fontSize: '0.8rem', color: md3.textMuted, marginBottom: '0.3rem' }}>Сухая масса</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 700, color: md3.textMain }}>{calculatedLeanMass} кг</div>
              </div>
              <div style={{ background: md3.bg, padding: '1.2rem', borderRadius: '16px', textAlign: 'center', border: `1px solid ${md3.border}` }}>
                <div style={{ fontSize: '0.8rem', color: md3.textMuted, marginBottom: '0.3rem' }}>Базовый калораж</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#d97706' }}>{calculatedBmr} ккал</div>
              </div>
            </div>

            <button type="button" onClick={() => setStep(5)} style={primaryButtonStyle}>
              Выбрать цель тренировок ➡️
            </button>
          </div>
        )}

        {/* STEP 5: GOAL SELECTION */}
        {step === 5 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
            <div style={{ textAlign: 'center', marginBottom: '0.5rem' }}>
              <h2 style={{ fontSize: '1.6rem', color: md3.textMain, fontWeight: 700 }}>Ваша цель? 🎯</h2>
              <p style={{ color: md3.textMuted, fontSize: '0.9rem', marginTop: '0.5rem' }}>
                Настроим ежедневную норму калорий под ваше направление.
              </p>
            </div>

            {message && (
              <div style={{ padding: '0.8rem 1rem', borderRadius: '12px', backgroundColor: '#fee2e2', color: '#b91c1c', fontSize: '0.85rem', fontWeight: 500 }}>
                {message}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
              {[
                { id: 'loss', title: 'Снижение веса', desc: 'Создание здорового дефицита калорий', icon: '📉' },
                { id: 'maintenance', title: 'Поддержание', desc: 'Баланс энергии и тонус тела', icon: '⚖️' },
                { id: 'gain', title: 'Набор массы', desc: 'Профицит калорий и силовые', icon: '📈' }
              ].map((item) => (
                <label
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '1rem',
                    padding: '1.2rem',
                    borderRadius: '16px',
                    cursor: 'pointer',
                    border: goal === item.id ? `2px solid ${md3.primary}` : `1px solid ${md3.border}`,
                    background: goal === item.id ? md3.primaryContainer : md3.bg,
                    transition: 'all 0.2s',
                  }}
                >
                  <input
                    type="radio"
                    name="goal"
                    value={item.id}
                    checked={goal === item.id}
                    onChange={() => setGoal(item.id as any)}
                    style={{ width: '20px', height: '20px', accentColor: md3.primary, cursor: 'pointer' }}
                  />
                  <div>
                    <strong style={{ display: 'block', color: goal === item.id ? md3.primary : md3.textMain, fontSize: '1rem' }}>
                      {item.title} {item.icon}
                    </strong>
                    <span style={{ fontSize: '0.8rem', color: goal === item.id ? md3.primary : md3.textMuted, opacity: 0.8 }}>
                      {item.desc}
                    </span>
                  </div>
                </label>
              ))}
            </div>

            <button type="button" disabled={loading} onClick={handleSaveGoal} style={{ ...primaryButtonStyle, opacity: loading ? 0.7 : 1 }}>
              {loading ? 'Сохранение...' : 'Продолжить ➡️'}
            </button>
          </div>
        )}

        {/* STEP 6: WELCOME TOUR */}
        {step === 6 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', textAlign: 'center' }}>
            <div style={{ minHeight: '160px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              {tourSlide === 1 && (
                <div>
                  <div style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>🎉</div>
                  <h2 style={{ fontSize: '1.6rem', color: md3.textMain, fontWeight: 700 }}>Добро пожаловать!</h2>
                  <p style={{ color: md3.textMuted, fontSize: '0.95rem', lineHeight: '1.5', marginTop: '0.8rem' }}>
                    Ваш персональный помощник по здоровью, тренировкам и питанию полностью настроен.
                  </p>
                </div>
              )}

              {tourSlide === 2 && (
                <div>
                  <div style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>🥗</div>
                  <h2 style={{ fontSize: '1.6rem', color: md3.textMain, fontWeight: 700 }}>Питание и КБЖУ</h2>
                  <p style={{ color: md3.textMuted, fontSize: '0.95rem', lineHeight: '1.5', marginTop: '0.8rem' }}>
                    Легко ведите учет блюд, контролируйте норму воды и следите за балансом БЖУ.
                  </p>
                </div>
              )}

              {tourSlide === 3 && (
                <div>
                  <div style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>💪</div>
                  <h2 style={{ fontSize: '1.6rem', color: md3.textMain, fontWeight: 700 }}>Тренировки и прогресс</h2>
                  <p style={{ color: md3.textMuted, fontSize: '0.95rem', lineHeight: '1.5', marginTop: '0.8rem' }}>
                    Отслеживайте динамику изменений тела, фиксируйте замеры и достигайте результатов!
                  </p>
                </div>
              )}
            </div>

            {/* Индикаторы страниц (точки) */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', margin: '1rem 0' }}>
              {[1, 2, 3].map((slide) => (
                <span
                  key={slide}
                  style={{
                    width: tourSlide === slide ? '24px' : '8px',
                    height: '8px',
                    borderRadius: '4px',
                    background: tourSlide === slide ? md3.primary : md3.surfaceVariant,
                    transition: 'all 0.3s',
                  }}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                if (tourSlide < 3) setTourSlide(tourSlide + 1);
                else router.push('/dashboard');
              }}
              style={primaryButtonStyle}
            >
              {tourSlide < 3 ? 'Далее ➡️' : 'Войти в приложение 🚀'}
            </button>
          </div>
        )}

      </div>
    </main>
  );
}