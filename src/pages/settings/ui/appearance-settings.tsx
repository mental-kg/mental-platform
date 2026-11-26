import { useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { Button } from '@/shared/ui';
import {
  setThemePreference,
  useThemePreference,
  type ThemePreference,
} from '@/shared/lib/theme';

const themes = [
  { value: 'light', title: 'Светлая', Icon: Sun },
  { value: 'dark', title: 'Тёмная', Icon: Moon },
  { value: 'system', title: 'Как на устройстве', Icon: Monitor },
] satisfies { value: ThemePreference; title: string; Icon: typeof Sun }[];

export function AppearanceSettings() {
  const preference = useThemePreference();
  const [temporary, setTemporary] = useState(false);
  return (
    <section id="appearance" className="settings-section">
      <h2>Оформление</h2>
      <p>Выберите тему для этого браузера.</p>
      <div
        className="settings-theme-options"
        role="group"
        aria-label="Тема оформления"
      >
        {themes.map(({ value, title, Icon }) => (
          <Button
            key={value}
            className="settings-theme"
            variant="outline"
            aria-pressed={preference === value}
            onClick={() => {
              setTemporary(!setThemePreference(value));
            }}
          >
            <Icon size={18} aria-hidden="true" />
            {title}
          </Button>
        ))}
      </div>
      {temporary && (
        <p role="status">
          Тема применена. Браузер не разрешил сохранить выбор после закрытия
          страницы.
        </p>
      )}
    </section>
  );
}
