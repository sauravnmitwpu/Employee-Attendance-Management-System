import React from 'react';

interface DashboardCardProps {
  title: string;
  value: string | number;
  subtitle: string;
  tone?: 'default' | 'primary' | 'success' | 'warning';
  onClick?: () => void;
}

export const DashboardCard: React.FC<DashboardCardProps> = ({
  title,
  value,
  subtitle,
  tone = 'default',
  onClick,
}) => {
  const valueColor =
    tone === 'primary'
      ? 'text-[#1F3A52]'
      : tone === 'success'
      ? 'text-[#166534]'
      : tone === 'warning'
      ? 'text-[#B45309]'
      : 'text-[#1C1F24]';

  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      onClick={onClick}
      className={`editorial-card p-5 text-left w-full flex flex-col justify-between transition-colors ${
        onClick ? 'hover:border-[#CFC8BC] cursor-pointer' : ''
      }`}
    >
      <p className="text-xs font-medium text-[#5E646E]">{title}</p>
      <p className={`mt-2.5 text-3xl font-semibold tracking-tight tabular-nums font-mono ${valueColor}`}>
        {value}
      </p>
      <p className="mt-2 text-xs text-[#5E646E]">{subtitle}</p>
    </Tag>
  );
};
