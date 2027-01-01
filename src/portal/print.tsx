'use client';

export const Print = ({ children }: { children: React.ReactNode }) => <button type="button" onClick={() => window.print()}>{children}</button>;
