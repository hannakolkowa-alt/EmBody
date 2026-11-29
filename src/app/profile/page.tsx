'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { md3 } from '@/components/ui/MD3Theme';

interface UserProfile {
  first_name: string;
  last_name: string;
  gender: string;
  height: number;
  theme: string;
}

interface LatestMeasurement {
  body_type: string;
  neck_cm: number;
  shoulders_cm: number;
  chest_cm: number;
  waist_cm: number;
  hips_cm: number;
}

export default function ProfilePage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile>({
    first_name: '',
    last_name: '',
    gender: 'female',
    height: 170,
    theme: 'light',
  });

  const [measurements, setMeasurements] = useState<LatestMeasurement>({
    body_type: 'Песочные часы',
    neck_cm: 32,
    shoulders_cm: 95,
    chest_cm: 90,
    waist_cm: 68,
    hips_cm: 96,
  });

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState('');

  const [statusMsg, setStatusMsg] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const savedId = localStorage.getItem('embody_user_id');
    if (savedId) {
      setUserId(savedId);
      loadProfileData(savedId);
    }
  }, []);

  const loadProfileData = async (uid: string) => {
    const { data: userData } = await supabase
      .from('users')
      .select('*')
      .eq('id', uid)
      .single();

    if (userData) {
      setProfile({
        first_name: userData.first_name || '',
        last_name: userData.last_name || '',
        gender: userData.gender || 'female',
        height: userData.height || 170,
        theme: userData.theme || 'light',
      });
    }

    const { data: measData } = await supabase
      .from('body_measurements')
      .select('*')
      .eq('user_id', uid)
      .order('recorded_at', { ascending: false })
      .limit(1);

    if (measData && measData.length > 0) {
      const m = measData[0];
      setMeasurements({
        body_type: m.body_type || 'Стандарт',
        neck_cm: m.neck_cm || 0,
        shoulders_cm: m.shoulders_cm || 0,
        chest_cm: m.chest_cm || 0,
        waist_cm: m.waist_cm || 0,
        hips_cm: m.hips_cm || 0,
      });
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;

    setLoading(true);
    setStatusMsg('');

    const { error: userErr } = await supabase
      .from('users')
      .update({
        first_name: profile.first_name.trim(),
        last_name: profile.last_name.trim(),
        gender: profile.gender,
        height: Number(profile.height),
        theme: profile.theme,
      })
      .eq('id', userId);

    if (userErr) {
      setStatusMsg(`Ошибка сохранения профиля: ${userErr.message}`);
      setLoading(false);
      return;
    }

    const today = new Date().toISOString().split('T')[0];
    const { data: existingMeas } = await supabase
      .from('body_measurements')
      .select('id')
      .eq('user_id', userId)
      .eq('recorded_at', today)
      .single();

    if (existingMeas) {
      // body_type НЕ обновляем — он не редактируется вручную
      await supabase
        .from('body_measurements')
        .update({
          neck_cm: Number(measurements.neck_cm),
          shoulders_cm: Number(measurements.shoulders_cm),
          chest_cm: Number(measurements.chest_cm),
          waist_cm: Number(measurements.waist_cm),
          hips_cm: Number(measurements.hips_cm),
        })
        .eq('id', existingMeas.id);
    } else {
      // при первой вставке за день body_type нужен — берём загруженное значение
      await supabase.from('body_measurements').insert([{
        user_id: userId,
        weight: 60.0,
        body_type: measurements.body_type,
        neck_cm: Number(measurements.neck_cm),
        shoulders_cm: Number(measurements.shoulders_cm),
        chest_cm: Number(measurements.chest_cm),
        waist_cm: Number(measurements.waist_cm),
        hips_cm: Number(measurements.hips_cm),
        recorded_at: today,
      }]);
    }

    setStatusMsg('Профиль успешно обновлен! ✅');
    setLoading(false);
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setPasswordMsg('Новые пароли не совпадают!');
      return;
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      setPasswordMsg(`Ошибка: ${error.message}`);
    } else {
      setPasswordMsg('Пароль успешно изменен! ✅');
      setTimeout(() => {
        setShowPasswordModal(false);
        setOldPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setPasswordMsg('');
      }, 1500);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('embody_user_id');
    window.location.href = '/'; 
  };

  // --- СТИЛИ MD3 ---
  const cardStyle: React.CSSProperties = {
    background: md3.surface,
    padding: '2rem',
    borderRadius: md3.radius,
    border: `1px solid ${md3.border}`,
    boxShadow: '0 8px 24px rgba(56, 102, 65, 0.04)',
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '0.8rem 1rem',
    borderRadius: '12px',
    border: `1px solid ${md3.border}`,
    background: md3.bg,
    color: md3.textMain,
    fontSize: '0.95rem',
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
    transition: 'opacity 0.2s',
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '0.8rem',
    fontWeight: 600,
    marginBottom: '0.4rem',
    color: md3.textMuted,
  };

  const initials = (profile.first_name?.[0] || '') + (profile.last_name?.[0] || '');
  const avatarLetter = initials.toUpperCase() || '👤';

  return (
    <div style={{ width: '100%', background: md3.bg, padding: '1rem', borderRadius: '36px' }}>
      
      {/* ЗАГОЛОВОК */}
      <div style={{ marginBottom: '2rem', padding: '0 1rem' }}>
        <h1 style={{ margin: '0 0 0.5rem 0', fontSize: '2rem', color: md3.textMain, fontWeight: 700 }}>
          ⚙️ Профиль и настройки
        </h1>
        <p style={{ margin: 0, color: md3.textMuted, fontSize: '1rem' }}>
          Управляй своими данными и параметрами тела
        </p>
      </div>

      <form onSubmit={handleSaveProfile}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: '1.5rem', marginBottom: '1.5rem' }}>
          
          {/* ЛЕВАЯ КОЛОНКА: АВАТАР + ЛИЧНЫЕ ДАННЫЕ (8 колонок) */}
          <div style={{ gridColumn: 'span 8', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* ЛИЧНЫЕ ДАННЫЕ */}
            <div style={{ ...cardStyle }}>
              <h3 style={{ margin: '0 0 1.5rem 0', color: md3.textMain, fontSize: '1.2rem', fontWeight: 700 }}>
                👤 Личные данные
              </h3>
              
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
                <div>
                  <label style={labelStyle}>Имя</label>
                  <input
                    type="text"
                    value={profile.first_name}
                    onChange={(e) => setProfile({ ...profile, first_name: e.target.value })}
                    required
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Фамилия</label>
                  <input
                    type="text"
                    value={profile.last_name}
                    onChange={(e) => setProfile({ ...profile, last_name: e.target.value })}
                    style={inputStyle}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                <div>
                  <label style={labelStyle}>Пол</label>
                  <select
                    value={profile.gender}
                    onChange={(e) => setProfile({ ...profile, gender: e.target.value })}
                    style={{ ...inputStyle, cursor: 'pointer' }}
                  >
                    <option value="female">Женский</option>
                    <option value="male">Мужской</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Рост (см)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={profile.height}
                    onChange={(e) => setProfile({ ...profile, height: Number(e.target.value) })}
                    style={inputStyle}
                  />
                </div>
              </div>
            </div>

            {/* ОБХВАТЫ ТЕЛА */}
            <div style={{ ...cardStyle }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h3 style={{ margin: 0, color: md3.textMain, fontSize: '1.2rem', fontWeight: 700 }}>
                  📏 Обхваты тела
                </h3>
                <span style={{ fontSize: '0.8rem', color: md3.textMuted, background: md3.surfaceVariant, padding: '0.4rem 0.8rem', borderRadius: '8px', fontWeight: 500 }}>
                  в сантиметрах
                </span>
              </div>

              {/* Тип фигуры — только для чтения */}
              <div style={{ marginBottom: '1rem' }}>
                <label style={labelStyle}>Тип фигуры</label>
                <div style={{
                  background: md3.primaryContainer,
                  color: md3.primary,
                  padding: '0.8rem 1rem',
                  borderRadius: '12px',
                  fontSize: '0.95rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  border: `1px solid ${md3.border}`,
                  cursor: 'default',
                }}>
                  ⚖️ {measurements.body_type || 'Не определён'}
                  <span style={{
                    fontSize: '0.7rem',
                    fontWeight: 500,
                    opacity: 0.6,
                    marginLeft: '0.3rem',
                  }}>
                  </span>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '1rem' }}>
                {[
                  { label: 'Шея', key: 'neck_cm' as const },
                  { label: 'Плечи', key: 'shoulders_cm' as const },
                  { label: 'Грудь', key: 'chest_cm' as const },
                  { label: 'Талия', key: 'waist_cm' as const },
                  { label: 'Бёдра', key: 'hips_cm' as const },
                ].map((item) => (
                  <div 
                    key={item.key}
                    style={{
                      background: md3.bg,
                      padding: '1rem',
                      borderRadius: '16px',
                      border: `1px solid ${md3.border}`,
                    }}
                  >
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.5rem', color: md3.textMuted }}>
                      {item.label}
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={measurements[item.key]}
                      onChange={(e) => setMeasurements({ ...measurements, [item.key]: Number(e.target.value) })}
                      style={{
                        ...inputStyle,
                        background: md3.surface,
                        padding: '0.5rem 0.7rem',
                        fontSize: '1rem',
                        fontWeight: 700,
                        textAlign: 'center',
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>

          </div>

          {/* ПРАВАЯ КОЛОНКА: АВАТАР + НАСТРОЙКИ (4 колонки) */}
          <div style={{ gridColumn: 'span 4', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* АВАТАР + КАРТОЧКА ПРОФИЛЯ */}
            <div style={{ 
              ...cardStyle, 
              background: `linear-gradient(135deg, ${md3.surface} 0%, ${md3.primaryContainer} 150%)`,
              textAlign: 'center',
            }}>
              <div style={{ 
                width: '110px', 
                height: '110px', 
                borderRadius: '50%', 
                background: md3.primary,
                color: md3.onPrimary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '2.5rem',
                fontWeight: 800,
                margin: '0 auto 1.2rem auto',
                boxShadow: '0 15px 35px rgba(56, 102, 65, 0.2)',
              }}>
                {avatarLetter}
              </div>
              <h3 style={{ margin: '0 0 0.3rem 0', color: md3.textMain, fontSize: '1.3rem', fontWeight: 700 }}>
                {profile.first_name || 'Без имени'} {profile.last_name}
              </h3>
              <p style={{ margin: '0 0 1rem 0', color: md3.textMuted, fontSize: '0.9rem' }}>
                {profile.gender === 'male' ? '👨 Мужской профиль' : '👩 Женский профиль'} • {profile.height} см
              </p>
              <div style={{ 
                background: md3.surface, 
                padding: '0.7rem 1rem', 
                borderRadius: '12px', 
                border: `1px solid ${md3.border}`,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.85rem',
                fontWeight: 600,
                color: md3.textMain,
              }}>
                ⚖️ {measurements.body_type}
              </div>
            </div>

            {/* НАСТРОЙКИ АККАУНТА */}
            <div style={{ ...cardStyle, background: md3.surface }}>
              <h3 style={{ margin: '0 0 1.2rem 0', color: md3.textMain, fontSize: '1.1rem', fontWeight: 700 }}>
                🛡️ Аккаунт
              </h3>

              <div style={{ marginBottom: '1rem' }}>
                <label style={labelStyle}>Тема интерфейса</label>
                <select
                  value={profile.theme}
                  onChange={(e) => setProfile({ ...profile, theme: e.target.value })}
                  style={{ ...inputStyle, cursor: 'pointer' }}
                >
                  <option value="light">☀️ Светлая</option>
                  <option value="dark">🌙 Тёмная</option>
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(true)}
                  style={{
                    padding: '0.8rem 1rem',
                    background: md3.bg,
                    color: md3.textMain,
                    border: `1px solid ${md3.border}`,
                    borderRadius: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    fontSize: '0.9rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                  }}
                >
                  🔑 Изменить пароль
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  style={{
                    padding: '0.8rem 1rem',
                    background: '#fee2e2',
                    color: '#b91c1c',
                    border: 'none',
                    borderRadius: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    fontSize: '0.9rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                  }}
                >
                  🚪 Выйти из профиля
                </button>
              </div>
            </div>

          </div>

          {/* СТАТУС + КНОПКА СОХРАНЕНИЯ (12 колонок) */}
          <div style={{ gridColumn: 'span 12' }}>
            {statusMsg && (
              <div style={{ 
                padding: '1rem', 
                marginBottom: '1rem', 
                borderRadius: '12px', 
                background: '#dcfce7', 
                color: '#166534', 
                fontSize: '0.9rem',
                fontWeight: 500,
              }}>
                {statusMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{ ...primaryButtonStyle, width: '100%', padding: '1rem', opacity: loading ? 0.7 : 1 }}
            >
              {loading ? 'Сохранение...' : '💾 Сохранить изменения'}
            </button>
          </div>

        </div>
      </form>

      {/* МОДАЛЬНОЕ ОКНО СМЕНЫ ПАРОЛЯ */}
      {showPasswordModal && (
        <div style={{
          position: 'fixed', 
          inset: 0, 
          background: 'rgba(30, 37, 30, 0.4)', 
          zIndex: 50,
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center', 
          padding: '1rem',
          backdropFilter: 'blur(4px)',
        }}>
          <div style={{ 
            background: md3.surface, 
            padding: '2.5rem', 
            borderRadius: '24px', 
            width: '100%', 
            maxWidth: '420px', 
            boxShadow: '0 20px 40px rgba(0,0,0,0.1)',
          }}>
            <h3 style={{ margin: '0 0 0.5rem 0', color: md3.textMain, fontSize: '1.4rem', fontWeight: 700 }}>
              🔑 Изменение пароля
            </h3>
            <p style={{ fontSize: '0.85rem', color: md3.textMuted, marginBottom: '1.5rem' }}>
              Введи новый пароль
            </p>

            <form onSubmit={handleChangePasswordSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={labelStyle}>Старый пароль</label>
                <input
                  type="password"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  required
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>Новый пароль</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>Подтвердите пароль</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  style={inputStyle}
                />
              </div>

              {passwordMsg && (
                <div style={{ 
                  color: passwordMsg.includes('✅') ? '#166534' : '#b91c1c', 
                  background: passwordMsg.includes('✅') ? '#dcfce7' : '#fee2e2',
                  fontSize: '0.85rem', 
                  fontWeight: 500,
                  padding: '0.7rem 1rem',
                  borderRadius: '10px',
                }}>
                  {passwordMsg}
                </div>
              )}

              <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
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
                  style={{ 
                    ...primaryButtonStyle, 
                    flex: 1,
                    padding: '0.8rem',
                  }}
                >
                  Обновить
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}