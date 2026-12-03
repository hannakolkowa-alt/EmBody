export type ThemeMode = 'light' | 'dark';

export interface Md3Palette {
  bg: string;
  surface: string;
  surfaceVariant: string;
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  textMain: string;
  textMuted: string;
  border: string;
  radius: string;
}

export const md3Light: Md3Palette = {
  bg: '#f4f6f0',
  surface: '#ffffff',
  surfaceVariant: '#e5ebd9',
  primary: '#386641',
  onPrimary: '#ffffff',
  primaryContainer: '#d3e8cd',
  textMain: '#1e251e',
  textMuted: '#556253',
  border: '#d2dcc8',
  radius: '20px',
};

export const md3Dark: Md3Palette = {
  bg: '#121611',
  surface: '#1a2018',
  surfaceVariant: '#252e22',
  primary: '#7cc489',
  onPrimary: '#0c2411',
  primaryContainer: '#213724',
  textMain: '#e8efe6',
  textMuted: '#a2b09f',
  border: '#2d392a',
  radius: '20px',
};

// Стандартный экспорт для обратной совместимости со старыми импортами
export const md3: Md3Palette = md3Light;

export function getMd3Palette(mode?: string | null): Md3Palette {
  return mode === 'dark' ? md3Dark : md3Light;
}