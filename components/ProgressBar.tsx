
import React from 'react';

interface ProgressBarProps {
    label: string;
    currentValue: number;
    goalValue: number;
    format?: 'currency' | 'number';
}

const ProgressBar: React.FC<ProgressBarProps> = ({
    label,
    currentValue,
    goalValue,
    format = 'number',
}) => {
    const percentage = goalValue > 0 ? (currentValue / goalValue) * 100 : 0;
    const safePercentage = Math.min(100, Math.max(0, percentage));

    const formatValue = (value: number) => {
        if (format === 'currency') {
            return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        }
        return value.toLocaleString('pt-BR');
    };

    return (
        <div className="progress-bar-container">
            <div className="flex justify-between items-end mb-2">
                <span className="text-lg font-semibold text-text-main">{label}</span>
                <span className="text-base font-medium text-text-muted">
                    <span className="font-bold text-primary">{formatValue(currentValue)}</span> / {formatValue(goalValue)}
                </span>
            </div>
            <div className="w-full bg-border rounded-full h-4 overflow-hidden">
                <div
                    className="progress-bar-fill bg-primary h-4 rounded-full transition-all duration-700 ease-out"
                    style={{ width: `${safePercentage}%` }}
                ></div>
            </div>
            <div className="text-right mt-1 text-sm font-bold text-primary">
                {safePercentage.toFixed(1)}%
            </div>
        </div>
    );
};

export default ProgressBar;