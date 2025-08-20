
import React from 'react';

interface GoalCardProps {
    title: string;
    value: number | string;
    icon: React.ReactNode;
}

const GoalCard: React.FC<GoalCardProps> = ({ title, value, icon }) => {
    return (
        <div className="goal-card bg-surface/80 backdrop-blur-md border border-border p-6 rounded-xl shadow-lg flex items-center gap-6 transform transition-transform hover:-translate-y-1">
            <div className="bg-brand p-4 rounded-full">
                {icon}
            </div>
            <div>
                <p className="text-text-muted font-medium">{title}</p>
                <p className="text-text-main text-3xl font-extrabold">{value.toLocaleString('pt-BR')}</p>
            </div>
        </div>
    );
};

export default GoalCard;