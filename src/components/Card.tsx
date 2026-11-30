import type { ReactNode } from 'react';

type CardProps = {
  children: ReactNode;
  className?: string;
};

export default function Card({ children, className = '' }: CardProps) {
  return (
    <div className={`rounded-card bg-paper p-5 shadow-sheet sm:p-6 ${className}`}>{children}</div>
  );
}
