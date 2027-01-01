import type { Province } from '@/shared/members/places';
import { MAP, MAP_SIZE } from './provinces';

type Props = { label: string; names: Record<Province, string>; chosen: string; choose: (province: Province) => void };

/** The same choice as the list next to it. Every province is a button, so the keyboard works too. */
export const ProvinceMap = ({ label, names, chosen, choose }: Props) => (
  <svg viewBox={MAP_SIZE} role="group" aria-label={label} className="w-full max-w-130" strokeLinejoin="round">
    {MAP.map(([province, shape]) => (
      <path
        key={province} d={shape} role="button" tabIndex={0} aria-label={names[province]} aria-pressed={chosen === province}
        className="cursor-pointer fill-navy stroke-white stroke-2 outline-none transition-[fill] hover:fill-navy/75 focus-visible:fill-navy/75 focus-visible:stroke-yellow focus-visible:stroke-[4] aria-pressed:fill-yellow focus-visible:aria-pressed:stroke-navy"
        onClick={() => choose(province)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault(); // else the space bar scrolls the page
          choose(province);
        }}
      >
        <title>{names[province]}</title>
      </path>
    ))}
  </svg>
);
