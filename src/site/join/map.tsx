import type { Province } from '@/shared/members/places';
import { MAP, MAP_SIZE } from './provinces';

type Props = { label: string; names: Record<Province, string>; chosen: string; choose: (province: Province) => void };

/** The same choice as the list next to it. Every province is a button, so the keyboard works too. */
export const ProvinceMap = ({ label, names, chosen, choose }: Props) => (
  <svg viewBox={MAP_SIZE} role="group" aria-label={label} className="w-full max-w-130" strokeLinejoin="round">
    {MAP.map(([province, shape]) => (
      <path
        key={province} d={shape} role="button" tabIndex={0} aria-label={names[province]} aria-pressed={chosen === province}
        className="cursor-pointer fill-soft/25 stroke-navy stroke-2 outline-none hover:fill-soft/60 focus-visible:stroke-white focus-visible:stroke-[4] aria-pressed:fill-yellow"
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
