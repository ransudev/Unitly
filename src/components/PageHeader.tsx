import type { ReactNode } from 'react';

type PageHeaderProps = {
  title: string;
  children?: ReactNode;
};

/** Page title that sits on the blue band drawn by Layout. */
export default function PageHeader({ title, children }: PageHeaderProps) {
  return (
    <div className="space-y-1.5 text-white">
      <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight sm:text-4xl">{title}</h1>
      {children && <p className="max-w-prose text-sm text-white/75 sm:text-base">{children}</p>}
    </div>
  );
}
