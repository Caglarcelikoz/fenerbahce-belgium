import SearchForm from 'next/form';
import Link from 'next/link';
import { addressOf } from './address';
import { FilterChip } from './filter-chip';
import { Icon } from './icon';

type Filter = Partial<Record<string, string>>;
type List = { path: string; filter: Filter };

/** Keeps the other filters when a small form changes one of them. */
const Others = ({ filter, without }: { filter: Filter; without: string[] }) =>
  Object.entries(filter).map(([name, value]) => value && !without.includes(name) && <input key={name} type="hidden" name={name} value={value} />);

export const Search = ({ path, filter, name, label }: List & { name: string; label: string }) => (
  // A new key after another filter, because a browser keeps what was typed before.
  <SearchForm action={path} key={addressOf('', filter)} scroll={false} prefetch={false} role="search" className="relative block">
    <Others filter={filter} without={[name]} />
    <input type="search" name={name} defaultValue={filter[name]} aria-label={label} placeholder={label} maxLength={100} enterKeyHint="search" className="pr-14 placeholder:text-muted" />
    <button aria-label="Ara" className="absolute inset-y-0 right-0 w-12 min-w-0 bg-transparent px-0 text-navy"><Icon name="search" /></button>
  </SearchForm>
);

/** Every choice is a link, so it works at once and with the keyboard. `options` starts with the choice that filters nothing. */
export function Choice({ path, filter, name, label, options }: List & { name: string; label: string; options: [value: string, label: string][] }) {
  const chosen = filter[name] ?? '';
  const to = (value: string) => addressOf(path, { ...filter, [name]: value });
  return (
    <FilterChip label={label} value={chosen && (options.find(([value]) => value === chosen)?.[1] ?? '')} without={to('')}>
      <ul>
        {options.map(([value, text]) => (
          <li key={value}>
            <Link href={to(value)} scroll={false} prefetch={false} aria-current={value === chosen ? 'true' : undefined}
              className="flex min-h-11 items-center justify-between gap-2 rounded-lg px-3 text-sm no-underline hover:bg-back aria-[current=true]:bg-back aria-[current=true]:font-semibold">
              {text}{value === chosen && <Icon name="check" />}
            </Link>
          </li>
        ))}
      </ul>
    </FilterChip>
  );
}

const day = new Intl.DateTimeFormat('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });

export function Days({ path, filter, from, to }: List & { from: string; to: string }) {
  const [first, last] = [from, to].map((name) => (filter[name] ? day.format(new Date(filter[name])) : ''));
  const value = first && last ? (first === last ? first : `${first} – ${last}`) : first ? `${first} ve sonrası` : last && `${last} ve öncesi`;
  return (
    <FilterChip label="Tarih" value={value} without={addressOf(path, { ...filter, [from]: '', [to]: '' })}>
      <SearchForm action={path} scroll={false} prefetch={false} className="p-2">
        <Others filter={filter} without={[from, to]} />
        <label>İlk gün<input name={from} type="date" defaultValue={filter[from]} /></label>
        <label>Son gün<input name={to} type="date" defaultValue={filter[to]} /></label>
        <button className="justify-self-stretch">Uygula</button>
      </SearchForm>
    </FilterChip>
  );
}
