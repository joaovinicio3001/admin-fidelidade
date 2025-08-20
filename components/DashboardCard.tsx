import React from 'react';

interface DashboardCardProps {
  title: string;
  value: string;
  icon: React.ReactNode;
  color: string;
  change?: string;
  changeType?: 'positive' | 'negative';
}

const getAccentColor = (colorClass: string) => {
    const colorMap: { [key: string]: string } = {
        'bg-green-600': 'border-green-500',
        'bg-blue-600': 'border-blue-500',
        'bg-yellow-500': 'border-yellow-400',
        'bg-red-600': 'border-red-500'
    };
    return colorMap[colorClass] || 'border-transparent';
}

const DashboardCard: React.FC<DashboardCardProps> = ({ title, value, icon, color, change, changeType }) => {
  return (
    <div className={`bg-surface/80 backdrop-blur-md border border-border rounded-xl p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-brand/10 border-t-4 ${getAccentColor(color)}`}>
      <div className="flex justify-between items-start">
        <div className="flex flex-col">
            <p className="text-sm font-medium text-text-muted">{title}</p>
            <p className="text-3xl font-extrabold text-text-main mt-1">{value}</p>
        </div>
        <div className={`p-3 rounded-lg ${color}`}>
          {icon}
        </div>
      </div>
      <div className="mt-4 flex items-center">
        <span className={`text-xs font-semibold ${changeType === 'positive' ? 'text-green-400' : 'text-red-400'}`}>
          {change}
        </span>
        <span className="text-xs text-text-muted ml-1">vs. ontem</span>
      </div>
    </div>
  );
};

export default DashboardCard;