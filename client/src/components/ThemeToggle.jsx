import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

const THEME_KEY = 'tenantos_theme';

export function ThemeToggle({ className = '' }) {
  const [isLight, setIsLight] = useState(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('light', isLight);
    root.classList.toggle('dark', !isLight);
    root.dataset.theme = isLight ? 'light' : 'dark';
    localStorage.setItem(THEME_KEY, isLight ? 'light' : 'dark');
  }, [isLight]);

  return (
    <button
      type="button"
      onClick={() => setIsLight((prev) => !prev)}
      aria-label="Toggle light and dark theme"
      aria-pressed={isLight}
      className={`inline-flex items-center gap-1 rounded-full border border-[#27272A] bg-[#111114] p-1 transition-colors ${className}`}
    >
      <span
        className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
          isLight ? 'bg-[#8B5CF6] text-white' : 'text-[#A1A1AA]'
        }`}
      >
        <Sun className="h-3.5 w-3.5" />
      </span>
      <span
        className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
          !isLight ? 'bg-[#8B5CF6] text-[#09090B]' : 'text-[#A1A1AA]'
        }`}
      >
        <Moon className="h-3.5 w-3.5" />
      </span>
    </button>
  );
}

export default ThemeToggle;