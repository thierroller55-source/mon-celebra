import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import GlassCard from '../design-system/GlassCard.jsx';

function getTarget(date, startTime) {
  if (!date) return null;
  const iso = `${String(date).slice(0, 10)}T${startTime || '00:00'}:00`;
  const target = new Date(iso);
  return Number.isNaN(target.getTime()) ? null : target;
}

function diffParts(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

export default function Countdown({ date, startTime }) {
  const { t } = useTranslation();
  const target = useMemo(() => getTarget(date, startTime), [date, startTime]);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!target) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [target]);

  if (!target) return null;

  const remaining = target.getTime() - now;
  if (remaining <= 0) {
    return (
      <GlassCard className="px-6 py-5 text-center">
        <p className="text-body font-semibold text-gold">{t('countdown.started')}</p>
      </GlassCard>
    );
  }

  const parts = diffParts(remaining);
  const items = [
    { value: parts.days, label: t('countdown.days') },
    { value: parts.hours, label: t('countdown.hours') },
    { value: parts.minutes, label: t('countdown.minutes') },
    { value: parts.seconds, label: t('countdown.seconds') },
  ];

  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      {items.map((item) => (
        <GlassCard
          key={item.label}
          className="flex min-w-[88px] flex-col items-center px-4 py-4"
        >
          <span className="numeric font-heading text-3xl font-bold text-gold">
            {item.value}
          </span>
          <span className="mt-1 font-ui text-label font-semibold uppercase tracking-label text-muted">
            {item.label}
          </span>
        </GlassCard>
      ))}
    </div>
  );
}
