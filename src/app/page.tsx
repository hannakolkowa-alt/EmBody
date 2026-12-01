'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';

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
          fontFamily: 'sans-serif',
        }}
      >
        <p style={{ color: '#666' }}>Загрузка EmBody...</p>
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

  return (
    <main
      style={{
        maxWidth: '460px',
        margin: '3rem auto',
        padding: '2rem',
        borderRadius: '12px',
        boxShadow: '0 8px 24px rgba(0,0,0,0.1)',
        fontFamily: 'sans-serif',
        backgroundColor: '#fff',
      }}
    >
      {/* STEP 1: AUTH */}
      {step === 1 && (
        <div>
          <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
            <h1 style={{ fontSize: '1.8rem', color: '#0070f3', marginBottom: '0.3rem' }}>EmBody</h1>
            <p style={{ color: '#666', fontSize: '0.9rem' }}>
              Ваш персональный путеводитель по фитнесу и здоровью
            </p>
          </div>

          <div style={{ display: 'flex', marginBottom: '1.5rem', borderBottom: '2px solid #eee' }}>
            <button
              type="button"
              onClick={() => {
                setIsLoginTab(true);
                setMessage('');
              }}
              style={{
                flex: 1,
                padding: '0.8rem',
                background: 'none',
                border: 'none',
                fontWeight: 'bold',
                cursor: 'pointer',
                borderBottom: isLoginTab ? '2px solid #0070f3' : 'none',
                color: isLoginTab ? '#0070f3' : '#666',
              }}
            >
              Вход
            </button>
            <button
              type="button"
              onClick={() => {
                setIsLoginTab(false);
                setMessage('');
              }}
              style={{
                flex: 1,
                padding: '0.8rem',
                background: 'none',
                border: 'none',
                fontWeight: 'bold',
                cursor: 'pointer',
                borderBottom: !isLoginTab ? '2px solid #0070f3' : 'none',
                color: !isLoginTab ? '#0070f3' : '#666',
              }}
            >
              Регистрация
            </button>
          </div>

          {message && (
            <div
              style={{
                padding: '0.8rem',
                marginBottom: '1rem',
                borderRadius: '6px',
                backgroundColor: '#ffebe9',
                color: '#cf222e',
                fontSize: '0.9rem',
              }}
            >
              {message}
            </div>
          )}

          {isLoginTab ? (
            <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.3rem', fontSize: '0.85rem', fontWeight: 'bold' }}>
                  Логин:
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  placeholder="anna_fit"
                  style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.3rem', fontSize: '0.85rem', fontWeight: 'bold' }}>
                  Пароль:
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }}
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                style={{
                  padding: '0.8rem',
                  backgroundColor: '#0070f3',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  marginTop: '0.5rem',
                }}
              >
                {loading ? 'Вход...' : 'Войти в аккаунт'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegisterStart} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: '0.2rem', fontSize: '0.8rem', fontWeight: 'bold' }}>
                    Имя:
                  </label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    required
                    placeholder="Имя"
                    style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: '0.2rem', fontSize: '0.8rem', fontWeight: 'bold' }}>
                    Фамилия:
                  </label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    required
                    placeholder="Фамилия"
                    style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: '0.2rem', fontSize: '0.8rem', fontWeight: 'bold' }}>
                    Возраст:
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={120}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    required
                    placeholder="21"
                    style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: '0.2rem', fontSize: '0.8rem', fontWeight: 'bold' }}>
                    Пол:
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as 'female' | 'male')}
                    style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box', background: '#fff' }}
                  >
                    <option value="female">Женский</option>
                    <option value="male">Мужской</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '0.2rem', fontSize: '0.8rem', fontWeight: 'bold' }}>
                  Придумайте логин (только английские символы):
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  pattern="[A-Za-z0-9._]+"
                  title="Только английские буквы, цифры, точка и подчёркивание"
                  placeholder="user_login"
                  style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: '0.2rem', fontSize: '0.8rem', fontWeight: 'bold' }}>
                    Пароль (от 6 символов, англ., цифры, точки):
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    pattern="[A-Za-z0-9.]+"
                    title="Минимум 6 символов: только английские буквы, цифры и точки"
                    placeholder="••••••"
                    style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: '0.2rem', fontSize: '0.8rem', fontWeight: 'bold' }}>
                    Повтор пароля:
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={6}
                    pattern="[A-Za-z0-9.]+"
                    placeholder="••••••"
                    style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                style={{
                  padding: '0.8rem',
                  backgroundColor: '#0070f3',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  marginTop: '0.5rem',
                }}
              >
                {loading ? 'Создание аккаунта...' : 'Зарегистрироваться и продолжить ➡️'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* STEP 2: ANTHROPOMETRY */}
      {step === 2 && (
        <form onSubmit={handleSaveAnthropometry} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h2>Привет, {firstName}! 👋</h2>
          <p style={{ color: '#666', fontSize: '0.9rem', lineHeight: '1.4' }}>
            Давайте познакомимся поближе. Укажите ваши основные обхваты в сантиметрах, чтобы мы могли определить ваш тип фигуры.
          </p>

          <div>
            <label style={{ display: 'block', marginBottom: '0.3rem', fontSize: '0.85rem', fontWeight: 'bold' }}>
              Обхват шеи (см):
            </label>
            <input
              type="number"
              step="0.1"
              min="15"
              max="80"
              value={neck}
              onChange={(e) => setNeck(e.target.value)}
              required
              placeholder="33"
              style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.3rem', fontSize: '0.85rem', fontWeight: 'bold' }}>
              Обхват плеч (см):
            </label>
            <input
              type="number"
              step="0.1"
              min="40"
              max="200"
              value={shoulders}
              onChange={(e) => setShoulders(e.target.value)}
              required
              placeholder="105"
              style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.3rem', fontSize: '0.85rem', fontWeight: 'bold' }}>
              Обхват груди (см):
            </label>
            <input
              type="number"
              step="0.1"
              min="40"
              max="200"
              value={chest}
              onChange={(e) => setChest(e.target.value)}
              required
              placeholder="90"
              style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.3rem', fontSize: '0.85rem', fontWeight: 'bold' }}>
              Обхват талии (см):
            </label>
            <input
              type="number"
              step="0.1"
              min="30"
              max="200"
              value={waist}
              onChange={(e) => setWaist(e.target.value)}
              required
              placeholder="70"
              style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.3rem', fontSize: '0.85rem', fontWeight: 'bold' }}>
              Обхват бедер (см):
            </label>
            <input
              type="number"
              step="0.1"
              min="40"
              max="220"
              value={hips}
              onChange={(e) => setHips(e.target.value)}
              required
              placeholder="96"
              style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }}
            />
          </div>

          <button
            type="submit"
            style={{
              padding: '0.8rem',
              backgroundColor: '#0070f3',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
              fontWeight: 'bold',
              cursor: 'pointer',
              marginTop: '0.5rem',
            }}
          >
            Далее ➡️
          </button>
        </form>
      )}

      {/* STEP 3: WEIGHT & HEIGHT */}
      {step === 3 && (
        <form onSubmit={handleSaveWeightAndCalculate} style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          <h2>Антропометрия тела ⚖️</h2>
          <p style={{ color: '#666', fontSize: '0.9rem', lineHeight: '1.4' }}>
            Почти готово! Осталось указать рост и текущий вес, чтобы программа произвела биометрические расчеты.
          </p>

          {message && (
            <div
              style={{
                padding: '0.8rem',
                borderRadius: '6px',
                backgroundColor: '#ffebe9',
                color: '#cf222e',
                fontSize: '0.9rem',
              }}
            >
              {message}
            </div>
          )}

          <div>
            <label style={{ display: 'block', marginBottom: '0.3rem', fontSize: '0.85rem', fontWeight: 'bold' }}>
              Рост (см):
            </label>
            <input
              type="number"
              step="0.1"
              min="100"
              max="250"
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              required
              placeholder="170"
              style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.3rem', fontSize: '0.85rem', fontWeight: 'bold' }}>
              Текущий вес (кг):
            </label>
            <input
              type="number"
              step="0.1"
              min="25"
              max="350"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              required
              placeholder="62.5"
              style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              padding: '0.8rem',
              backgroundColor: '#0070f3',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
              fontWeight: 'bold',
              cursor: 'pointer',
              marginTop: '0.5rem',
            }}
          >
            {loading ? 'Считаем параметры...' : 'Рассчитать показатели ✨'}
          </button>
        </form>
      )}

      {/* STEP 4: CALCULATIONS RESULT */}
      {step === 4 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          <h2>Ваши биометрические расчеты 📊</h2>
          <p style={{ color: '#666', fontSize: '0.9rem' }}>
            Мы проанализировали ваши данные и вот что получилось:
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
            <div style={{ background: '#f6f8fa', padding: '1rem', borderRadius: '8px', textAlign: 'center' }}>
              <div style={{ fontSize: '0.8rem', color: '#666' }}>Тип фигуры</div>
              <div style={{ fontSize: '1rem', fontWeight: 'bold', color: '#0070f3', marginTop: '0.3rem' }}>
                {bodyType}
              </div>
            </div>
            <div style={{ background: '#f6f8fa', padding: '1rem', borderRadius: '8px', textAlign: 'center' }}>
              <div style={{ fontSize: '0.8rem', color: '#666' }}>Процент жира</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 'bold', color: '#24292e', marginTop: '0.3rem' }}>
                {calculatedBodyFat}%
              </div>
            </div>
            <div style={{ background: '#f6f8fa', padding: '1rem', borderRadius: '8px', textAlign: 'center' }}>
              <div style={{ fontSize: '0.8rem', color: '#666' }}>Сухая масса тела</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 'bold', color: '#24292e', marginTop: '0.3rem' }}>
                {calculatedLeanMass} кг
              </div>
            </div>
            <div style={{ background: '#f6f8fa', padding: '1rem', borderRadius: '8px', textAlign: 'center' }}>
              <div style={{ fontSize: '0.8rem', color: '#666' }}>Базовый калораж (BMR)</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 'bold', color: '#2a6f97', marginTop: '0.3rem' }}>
                {calculatedBmr} ккал
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStep(5)}
            style={{
              padding: '0.8rem',
              backgroundColor: '#0070f3',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
              fontWeight: 'bold',
              cursor: 'pointer',
              marginTop: '0.5rem',
            }}
          >
            Выбрать цель тренировок ➡️
          </button>
        </div>
      )}

      {/* STEP 5: GOAL SELECTION */}
      {step === 5 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          <h2>Какая ваша главная цель? 🎯</h2>
          <p style={{ color: '#666', fontSize: '0.9rem' }}>
            Программа автоматически настроит ежедневную норму калорий под выбранное направление.
          </p>

          {message && (
            <div
              style={{
                padding: '0.8rem',
                borderRadius: '6px',
                backgroundColor: '#ffebe9',
                color: '#cf222e',
                fontSize: '0.9rem',
              }}
            >
              {message}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.8rem',
                padding: '1rem',
                border: goal === 'loss' ? '2px solid #0070f3' : '1px solid #ccc',
                borderRadius: '8px',
                cursor: 'pointer',
                background: goal === 'loss' ? '#f0f6fc' : '#fff',
              }}
            >
              <input
                type="radio"
                name="goal"
                value="loss"
                checked={goal === 'loss'}
                onChange={() => setGoal('loss')}
              />
              <div>
                <strong style={{ display: 'block' }}>Снижение веса (Похудение)</strong>
                <span style={{ fontSize: '0.8rem', color: '#666' }}>Создание здорового дефицита калорий</span>
              </div>
            </label>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.8rem',
                padding: '1rem',
                border: goal === 'maintenance' ? '2px solid #0070f3' : '1px solid #ccc',
                borderRadius: '8px',
                cursor: 'pointer',
                background: goal === 'maintenance' ? '#f0f6fc' : '#fff',
              }}
            >
              <input
                type="radio"
                name="goal"
                value="maintenance"
                checked={goal === 'maintenance'}
                onChange={() => setGoal('maintenance')}
              />
              <div>
                <strong style={{ display: 'block' }}>Поддержание текущего веса</strong>
                <span style={{ fontSize: '0.8rem', color: '#666' }}>Баланс энергии и тонус тела</span>
              </div>
            </label>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.8rem',
                padding: '1rem',
                border: goal === 'gain' ? '2px solid #0070f3' : '1px solid #ccc',
                borderRadius: '8px',
                cursor: 'pointer',
                background: goal === 'gain' ? '#f0f6fc' : '#fff',
              }}
            >
              <input
                type="radio"
                name="goal"
                value="gain"
                checked={goal === 'gain'}
                onChange={() => setGoal('gain')}
              />
              <div>
                <strong style={{ display: 'block' }}>Набор мышечной массы</strong>
                <span style={{ fontSize: '0.8rem', color: '#666' }}>Профицит калорий и силовые тренировки</span>
              </div>
            </label>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleSaveGoal}
            style={{
              padding: '0.8rem',
              backgroundColor: '#0070f3',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
              fontWeight: 'bold',
              cursor: 'pointer',
              marginTop: '0.5rem',
            }}
          >
            {loading ? 'Сохранение...' : 'Продолжить ➡️'}
          </button>
        </div>
      )}

      {/* STEP 6: WELCOME TOUR */}
      {step === 6 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', textAlign: 'center' }}>
          {tourSlide === 1 && (
            <div>
              <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>🎉</div>
              <h2>Добро пожаловать в EmBody!</h2>
              <p style={{ color: '#666', fontSize: '0.95rem', lineHeight: '1.5', marginTop: '0.8rem' }}>
                Ваш персональный помощник по здоровью, фитнес-тренировкам и питанию полностью настроен под ваши цели.
              </p>
            </div>
          )}

          {tourSlide === 2 && (
            <div>
              <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>🥗</div>
              <h2>Дневник питания и КБЖУ</h2>
              <p style={{ color: '#666', fontSize: '0.95rem', lineHeight: '1.5', marginTop: '0.8rem' }}>
                Здесь вы сможете легко вести учет съеденных блюд, контролировать норму воды и следить за балансом белков, жиров и углеводов.
              </p>
            </div>
          )}

          {tourSlide === 3 && (
            <div>
              <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>💪</div>
              <h2>Тренировки и прогресс</h2>
              <p style={{ color: '#666', fontSize: '0.9rem', lineHeight: '1.5', marginTop: '0.8rem' }}>
                Отслеживайте динамику изменений своего тела, фиксируйте замеры, улучшайте самочувствие и достигайте поставленных результатов!
              </p>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.4rem', margin: '0.5rem 0' }}>
            <span
              style={{
                width: tourSlide === 1 ? '24px' : '8px',
                height: '8px',
                borderRadius: '4px',
                background: tourSlide === 1 ? '#0070f3' : '#ccc',
                transition: 'width 0.3s',
              }}
            />
            <span
              style={{
                width: tourSlide === 2 ? '24px' : '8px',
                height: '8px',
                borderRadius: '4px',
                background: tourSlide === 2 ? '#0070f3' : '#ccc',
                transition: 'width 0.3s',
              }}
            />
            <span
              style={{
                width: tourSlide === 3 ? '24px' : '8px',
                height: '8px',
                borderRadius: '4px',
                background: tourSlide === 3 ? '#0070f3' : '#ccc',
                transition: 'width 0.3s',
              }}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              if (tourSlide < 3) {
                setTourSlide(tourSlide + 1);
              } else {
                router.push('/dashboard');
              }
            }}
            style={{
              padding: '0.8rem',
              backgroundColor: '#2ea44f',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
              fontWeight: 'bold',
              cursor: 'pointer',
            }}
          >
            {tourSlide < 3 ? 'Далее ➡️' : 'Готово! Войти в приложение 🚀'}
          </button>
        </div>
      )}
    </main>
  );
}