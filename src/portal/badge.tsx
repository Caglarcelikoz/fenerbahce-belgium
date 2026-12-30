const TONES = { good: 'bg-green-pale text-green', wait: 'bg-[#FFF3BF] text-[#5C4700]', stop: 'bg-red-pale text-red', plain: 'bg-back text-navy inset-ring inset-ring-line' };

export const Badge = ({ tone, children }: { tone: keyof typeof TONES; children: string }) => (
  <span className={`self-start rounded-md px-2.25 py-0.5 text-xs font-semibold whitespace-nowrap ${TONES[tone]}`}>{children}</span>
);
