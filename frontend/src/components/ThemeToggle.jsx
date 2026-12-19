import { Monitor, Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../context/ThemeContext.jsx';
import Menu from './design-system/Menu.jsx';

export default function ThemeToggle({ className = '' }) {
  const { theme, isDark, setTheme } = useTheme();
  const { t } = useTranslation();

  const Icon = theme === 'system' ? Monitor : isDark ? Moon : Sun;
  const base = 'border-line bg-glass text-ink';

  const items = [
    { id: 'light', label: t('common.themeLight'), icon: Sun, selected: theme === 'light', onSelect: () => setTheme('light') },
    { id: 'dark', label: t('common.themeDark'), icon: Moon, selected: theme === 'dark', onSelect: () => setTheme('dark') },
    { id: 'system', label: t('common.themeSystem'), icon: Monitor, selected: theme === 'system', onSelect: () => setTheme('system') },
  ];

  return (
    <Menu
      label={t('common.chooseTheme')}
      items={items}
      className={className}
      buttonClassName={`inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-pill border ${base}`}
      trigger={<Icon size={20} aria-hidden="true" />}
    />
  );
}
