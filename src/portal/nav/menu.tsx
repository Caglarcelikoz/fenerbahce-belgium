'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { type Place, placeOf, type Section, type Waiting } from './places';

const inCms = (path: string) => /^\/cms(\/|$)/.test(path);

/** The CMS and the other pages each have their own root layout, so going from one to the other is a full page load. */
function Go({ from, href, ...rest }: { from: string; href: string } & Omit<React.ComponentProps<'a'>, 'href'>) {
  return inCms(from) === inCms(href) ? <Link href={href} prefetch={inCms(href) ? false : undefined} {...rest} /> : <a href={href} {...rest} />;
}

/** In the CMS the address comes from the browser; a page of the portal gives its own. */
function useHere(sections: Section[], current?: string) {
  const path = usePathname();
  const here = current ?? path;
  return { here, found: placeOf(sections, here) };
}

export function Sections({ sections, current }: { sections: Section[]; current?: string }) {
  const { here, found } = useHere(sections, current);
  return (
    <nav className="bar-nav" aria-label="Bölümler">
      {sections.map((section) => <Go key={section.key} from={here} href={section.groups[0].places[0].href} aria-current={section.key === found?.section.key ? 'true' : undefined}>{section.label}</Go>)}
    </nav>
  );
}

export function Side({ sections, current, waiting }: { sections: Section[]; current?: string; waiting: Waiting }) {
  const { here, found } = useHere(sections, current);
  const [openAt, setOpenAt] = useState<string>(); // on a phone the menu closes by itself on the next page
  const section = found?.section ?? sections[0];
  const open = openAt === here;
  const count = ({ waiting: what }: Place) => (what && waiting[what]) || 0;
  return (
    <aside className="side" data-section={section.key}>
      <button type="button" className="side-open" aria-expanded={open} aria-controls="side-menu" onClick={() => setOpenAt(open ? undefined : here)}>
        <span>{found?.place.label ?? section.label}</span><span>Menü <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5" /></svg></span>
      </button>
      <nav id="side-menu" className="side-nav" data-open={open} aria-label={section.label}>
        {section.groups.map((group) => (
          <div key={group.label}>
            <p id={`menu-${group.label}`}>{group.label}</p>
            <ul aria-labelledby={`menu-${group.label}`}>
              {group.places.map((place) => (
                <li key={place.href}>
                  <Go from={here} href={place.href} aria-current={place.href === found?.place.href ? 'page' : undefined}>
                    {place.label}{count(place) > 0 && <b><span className="side-hidden">, bekleyen: </span>{count(place)}</b>}
                  </Go>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
