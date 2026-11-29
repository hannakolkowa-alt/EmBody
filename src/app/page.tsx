'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';

export default function HomePage() {
  const router = useRouter();
  
  const [step, setStep] = useState<number>(1);
  const [isLoginTab, setIsLoginTab] = useState<boolean>(true);
  const [checkingAuth, setCheckingAuth] = useState<boolean>(true);

  // Данные формы (без почты — только логин и пароль)
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('female');
  
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  
  const [neck, setNeck] = useState('');
  const [shoulders, setShoulders] = useState('');
  const [chest, setChest] = useState('');
  const [waist, setWaist] = useState('');
  const [hips, setHips] = useState('');
  
  const [goal, setGoal] = useState('maintenance');
  const [tourSlide, setTourSlide] = useState(1);

  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  // Вычисленные значения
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
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', fontFamily: 'sans-serif' }}>
        <p style={{ color: '#666' }}>Загрузка EmBody...</p>
      </div>
    );
  }

  // Обработка входа по логину и паролю
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('username', username.trim())
      .eq('password', password)
      .single();

    if (error || !data) {
      setMessage('Неверный логин или пароль!');
      setLoading(false);
    } else {
      localStorage.setItem('embody_user_id', data.id);
      router.push('/dashboard');
    }
  };

  // Шаг 1: Регистрация напрямую в таблицу users
  const handleRegisterStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setMessage('Пароли не совпадают!');
      return;
    }

    setLoading(true);
    setMessage('');

    // Проверяем, не занят ли логин
    const { data: existingUser } = await supabase
      .from('users')
      .select('id')
      .eq('username', username.trim())
      .maybeSingle();

    if (existingUser) {
      setMessage('Этот логин уже занят. Придумайте другой!');
      setLoading(false);
      return;
    }

    // Создаём пользователя в БД сразу со всеми базовыми данными
    const { data, error } = await supabase
      .from('users')
      .insert([{
        username: username.trim(),
        password: password,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        age: Number(age),
        gender: gender,
      }])
      .select()
      .single();

    if (error) {
      setMessage(`Ошибка регистрации: ${error.message}`);
      setLoading(false);
    } else if (data) {
      setUserId(data.id);
      localStorage.setItem('embody_user_id', data.id);
      setLoading(false);
      setStep(2); // Сразу переходим к обхватам
    }
  };

  // Шаг 2: Переход к весу и росту
  const handleSaveAnthropometry = (e: React.FormEvent) => {
    e.preventDefault();
    setStep(3);
  };

  // Шаг 3: Сохранение замеров в body_measurements, рост в users и расчёты
  const handleSaveWeightAndCalculate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const w = Number(weight);
    const h = Number(height);
    const a = Number(age);
    const n = Number(neck || 35);
    const wst = Number(waist || 75);
    const hp = Number(hips || 95);

    const currentUserId = userId || localStorage.getItem('embody_user_id');

    if (currentUserId) {
      await supabase.from('users').update({ height: h }).eq('id', currentUserId);

      await supabase.from('body_measurements').insert([{
        user_id: currentUserId,
        weight: w,
        neck_cm: n,
        shoulders_cm: Number(shoulders || 0),
        chest_cm: Number(chest || 0),
        waist_cm: wst,
        hips_cm: hp,
      }]);
    }

    // Формула % жира (ВМС США)
    let fat = gender === 'female' 
      ? 495 / (1.29579 - 0.35004 * Math.log10(wst + hp - n) + 0.22100 * Math.log10(h)) - 450
      : 495 / (1.0324 - 0.19077 * Math.log10(wst - n) + 0.15456 * Math.log10(h)) - 450;
    
    fat = Math.max(5, Math.min(50, isNaN(fat) ? 20 : Number(fat.toFixed(1))));
    const lean = Number((w * (1 - fat / 100)).toFixed(1));

    // Формула BMR (Миффлин-Сан Жеор)
    let bmr = (10 * w) + (6.25 * h) - (5 * a);
    bmr = gender === 'female' ? bmr - 161 : bmr + 5;
    bmr = Math.round(bmr);

    let type = 'Сбалансированный';
    if (gender === 'female') {
      if (hp - wst > 20) type = 'Песочные часы ⏳';
      else if (wst >= hp - 5) type = 'Прямоугольник / Яблоко 🍏';
      else type = 'Груша 🍐';
    } else {
      type = Number(shoulders) > Number(waist) + 10 ? 'Атлетический (V-образный) 🔺' : 'Прямоугольник 🟦';
    }

    setCalculatedBodyFat(fat);
    setCalculatedLeanMass(lean);
    setCalculatedBmr(bmr);
    setBodyType(type);

    setLoading(false);
    setStep(4);
  };

  // Шаг 5: Сохранение цели и целевых калорий
  const handleSaveGoal = async () => {
    let targetCalories = calculatedBmr * 1.2;
    if (goal === 'loss') targetCalories -= 400;
    if (goal === 'gain') targetCalories += 400;
    targetCalories = Math.round(targetCalories);

    const currentUserId = userId || localStorage.getItem('embody_user_id');

    if (currentUserId) {
      await supabase.from('users').update({
        target_goal: goal,
        daily_calories_target: targetCalories,
      }).eq('id', currentUserId);
    }

    setStep(6);
  };

  return (
    <main style={{
      maxWidth: '460px',
      margin: '3rem auto',
      padding: '2rem',
      borderRadius: '12px',
      boxShadow: '0 8px 24px rgba(0,0,0,0.1)',
      fontFamily: 'sans-serif',
      backgroundColor: '#fff'
    }}>
      
      {/* STEP 1: AUTH (ЛОГИН И ПАРОЛЬ) */}
      {step === 1 && (
        <div>
          <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
            <h1 style={{ fontSize: '1.8rem', color: '#0070f3', marginBottom: '0.3rem' }}>EmBody</h1>
            <p style={{ color: '#666', fontSize: '0.9rem' }}>Ваш персональный путеводитель по фитнесу и здоровью</p>
          </div>

          <div style={{ display: 'flex', marginBottom: '1.5rem', borderBottom: '2px solid #eee' }}>
            <button
              onClick={() => { setIsLoginTab(true); setMessage(''); }}
              style={{
                flex: 1, padding: '0.8rem', background: 'none', border: 'none',
                fontWeight: 'bold', cursor: 'pointer',
                borderBottom: isLoginTab ? '2px solid #0070f3' : 'none',
                color: isLoginTab ? '#0070f3' : '#666'
              }}
            >
              Вход
            </button>
            <button
              onClick={() => { setIsLoginTab(false); setMessage(''); }}
              style={{
                flex: 1, padding: '0.8rem', background: 'none', border: 'none',
                fontWeight: 'bold', cursor: 'pointer',
                borderBottom: !isLoginTab ? '2px solid #0070f3' : 'none',
                color: !isLoginTab ? '#0070f3' : '#666'
              }}
            >
              Регистрация
            </button>
          </div>

          {message && (
            <div style={{ padding: '0.8rem', marginBottom: '1rem', borderRadius: '6px', backgroundColor: '#ffebe9', color: '#cf222e', fontSize: '0.9rem' }}>
              {message}
            </div>
          )}

          {isLoginTab ? (
            <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.3rem', fontSize: '0.85rem', fontWeight: 'bold' }}>Логин:</label>
                <input type="text" value={username} onChange={e => setUsername(e.target.value)} required placeholder="anna_fit" style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.3rem', fontSize: '0.85rem', fontWeight: 'bold' }}>Пароль:</label>
                <input type="password" value={password} onChange={e => setPassword(e.target.value)} required placeholder="••••••••" style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
              </div>
              <button type="submit" disabled={loading} style={{ padding: '0.8rem', backgroundColor: '#0070f3', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', marginTop: '0.5rem' }}>
                {loading ? 'Вход...' : 'Войти в аккаунт'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegisterStart} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: '0.2rem', fontSize: '0.8rem', fontWeight: 'bold' }}>Имя:</label>
                  <input type="text" value={firstName} onChange={e => setFirstName(e.target.value)} required placeholder="Анна" style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: '0.2rem', fontSize: '0.8rem', fontWeight: 'bold' }}>Фамилия:</label>
                  <input type="text" value={lastName} onChange={e => setLastName(e.target.value)} required placeholder="Колкова" style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: '0.2rem', fontSize: '0.8rem', fontWeight: 'bold' }}>Возраст:</label>
                  <input type="number" value={age} onChange={e => setAge(e.target.value)} required placeholder="21" style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: '0.2rem', fontSize: '0.8rem', fontWeight: 'bold' }}>Пол:</label>
                  <select value={gender} onChange={e => setGender(e.target.value)} style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box', background: '#fff' }}>
                    <option value="female">Женский</option>
                    <option value="male">Мужской</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '0.2rem', fontSize: '0.8rem', fontWeight: 'bold' }}>Придумайте логин:</label>
                <input type="text" value={username} onChange={e => setUsername(e.target.value)} required placeholder="anna_fit" style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: '0.2rem', fontSize: '0.8rem', fontWeight: 'bold' }}>Пароль:</label>
                  <input type="password" value={password} onChange={e => setPassword(e.target.value)} required placeholder="••••••••" style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: '0.2rem', fontSize: '0.8rem', fontWeight: 'bold' }}>Повтор пароля:</label>
                  <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required placeholder="••••••••" style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
                </div>
              </div>

              <button type="submit" disabled={loading} style={{ padding: '0.8rem', backgroundColor: '#0070f3', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', marginTop: '0.5rem' }}>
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
            <label style={{ display: 'block', marginBottom: '0.3rem', fontSize: '0.85rem', fontWeight: 'bold' }}>Обхват шеи (см):</label>
            <input type="number" step="0.1" value={neck} onChange={e => setNeck(e.target.value)} required placeholder="33" style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.3rem', fontSize: '0.85rem', fontWeight: 'bold' }}>Обхват плеч (см):</label>
            <input type="number" step="0.1" value={shoulders} onChange={e => setShoulders(e.target.value)} required placeholder="105" style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.3rem', fontSize: '0.85rem', fontWeight: 'bold' }}>Обхват груди (см):</label>
            <input type="number" step="0.1" value={chest} onChange={e => setChest(e.target.value)} required placeholder="90" style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.3rem', fontSize: '0.85rem', fontWeight: 'bold' }}>Обхват талии (см):</label>
            <input type="number" step="0.1" value={waist} onChange={e => setWaist(e.target.value)} required placeholder="70" style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.3rem', fontSize: '0.85rem', fontWeight: 'bold' }}>Обхват бедер (см):</label>
            <input type="number" step="0.1" value={hips} onChange={e => setHips(e.target.value)} required placeholder="96" style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
          </div>

          <button type="submit" style={{ padding: '0.8rem', backgroundColor: '#0070f3', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', marginTop: '0.5rem' }}>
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

          <div>
            <label style={{ display: 'block', marginBottom: '0.3rem', fontSize: '0.85rem', fontWeight: 'bold' }}>Рост (см):</label>
            <input type="number" step="0.1" value={height} onChange={e => setHeight(e.target.value)} required placeholder="170" style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.3rem', fontSize: '0.85rem', fontWeight: 'bold' }}>Текущий вес (кг):</label>
            <input type="number" step="0.1" value={weight} onChange={e => setWeight(e.target.value)} required placeholder="62.5" style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
          </div>

          <button type="submit" disabled={loading} style={{ padding: '0.8rem', backgroundColor: '#0070f3', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', marginTop: '0.5rem' }}>
            {loading ? 'Считаем параметры...' : 'Рассчитать показатели ✨'}
          </button>
        </form>
      )}

      {/* STEP 4: CALCULATIONS RESULT */}
      {step === 4 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          <h2>Ваши биометрические расчеты 📊</h2>
          <p style={{ color: '#666', fontSize: '0.9rem' }}>Мы проанализировали ваши данные и вот что получилось:</p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
            <div style={{ background: '#f6f8fa', padding: '1rem', borderRadius: '8px', textAlign: 'center' }}>
              <div style={{ fontSize: '0.8rem', color: '#666' }}>Тип фигуры</div>
              <div style={{ fontSize: '1rem', fontWeight: 'bold', color: '#0070f3', marginTop: '0.3rem' }}>{bodyType}</div>
            </div>
            <div style={{ background: '#f6f8fa', padding: '1rem', borderRadius: '8px', textAlign: 'center' }}>
              <div style={{ fontSize: '0.8rem', color: '#666' }}>Процент жира</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 'bold', color: '#24292e', marginTop: '0.3rem' }}>{calculatedBodyFat}%</div>
            </div>
            <div style={{ background: '#f6f8fa', padding: '1rem', borderRadius: '8px', textAlign: 'center' }}>
              <div style={{ fontSize: '0.8rem', color: '#666' }}>Сухая масса тела</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 'bold', color: '#24292e', marginTop: '0.3rem' }}>{calculatedLeanMass} кг</div>
            </div>
            <div style={{ background: '#f6f8fa', padding: '1rem', borderRadius: '8px', textAlign: 'center' }}>
              <div style={{ fontSize: '0.8rem', color: '#666' }}>Базовый калораж (BMR)</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 'bold', color: '#2a6f97', marginTop: '0.3rem' }}>{calculatedBmr} ккал</div>
            </div>
          </div>

          <button onClick={() => setStep(5)} style={{ padding: '0.8rem', backgroundColor: '#0070f3', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', marginTop: '0.5rem' }}>
            Выбрать цель тренировок ➡️
          </button>
        </div>
      )}

      {/* STEP 5: GOAL SELECTION */}
      {step === 5 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          <h2>Какая ваша главная цель? 🎯</h2>
          <p style={{ color: '#666', fontSize: '0.9rem' }}>Программа автоматически настроит ежедневную норму калорий под выбранное направление.</p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', padding: '1rem', border: goal === 'loss' ? '2px solid #0070f3' : '1px solid #ccc', borderRadius: '8px', cursor: 'pointer', background: goal === 'loss' ? '#f0f6fc' : '#fff' }}>
              <input type="radio" name="goal" value="loss" checked={goal === 'loss'} onChange={e => setGoal(e.target.value)} />
              <div>
                <strong style={{ display: 'block' }}>Снижение веса (Похудение)</strong>
                <span style={{ fontSize: '0.8rem', color: '#666' }}>Создание здорового дефицита калорий</span>
              </div>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', padding: '1rem', border: goal === 'maintenance' ? '2px solid #0070f3' : '1px solid #ccc', borderRadius: '8px', cursor: 'pointer', background: goal === 'maintenance' ? '#f0f6fc' : '#fff' }}>
              <input type="radio" name="goal" value="maintenance" checked={goal === 'maintenance'} onChange={e => setGoal(e.target.value)} />
              <div>
                <strong style={{ display: 'block' }}>Поддержание текущего веса</strong>
                <span style={{ fontSize: '0.8rem', color: '#666' }}>Баланс энергии и тонус тела</span>
              </div>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', padding: '1rem', border: goal === 'gain' ? '2px solid #0070f3' : '1px solid #ccc', borderRadius: '8px', cursor: 'pointer', background: goal === 'gain' ? '#f0f6fc' : '#fff' }}>
              <input type="radio" name="goal" value="gain" checked={goal === 'gain'} onChange={e => setGoal(e.target.value)} />
              <div>
                <strong style={{ display: 'block' }}>Набор мышечной массы</strong>
                <span style={{ fontSize: '0.8rem', color: '#666' }}>Профицит калорий и силовые тренировки</span>
              </div>
            </label>
          </div>

          <button onClick={handleSaveGoal} style={{ padding: '0.8rem', backgroundColor: '#0070f3', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', marginTop: '0.5rem' }}>
            Продолжить ➡️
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
            <span style={{ width: tourSlide === 1 ? '24px' : '8px', height: '8px', borderRadius: '4px', background: tourSlide === 1 ? '#0070f3' : '#ccc', transition: 'width 0.3s' }}></span>
            <span style={{ width: tourSlide === 2 ? '24px' : '8px', height: '8px', borderRadius: '4px', background: tourSlide === 2 ? '#0070f3' : '#ccc', transition: 'width 0.3s' }}></span>
            <span style={{ width: tourSlide === 3 ? '24px' : '8px', height: '8px', borderRadius: '4px', background: tourSlide === 3 ? '#0070f3' : '#ccc', transition: 'width 0.3s' }}></span>
          </div>

          <button
            onClick={() => {
              if (tourSlide < 3) {
                setTourSlide(tourSlide + 1);
              } else {
                router.push('/dashboard');
              }
            }}
            style={{ padding: '0.8rem', backgroundColor: '#2ea44f', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}
          >
            {tourSlide < 3 ? 'Далее ➡️' : 'Готово! Войти в приложение 🚀'}
          </button>
        </div>
      )}

    </main>
  );
}