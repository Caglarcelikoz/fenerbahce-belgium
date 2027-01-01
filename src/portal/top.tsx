import { Bar } from './nav/bar';
import { Side } from './nav/menu';
import { readMenu } from './nav/read';

/** The bar and the menu of a page. `current` is the address of the place in the menu, not of the page itself. */
export async function Top({ current }: { current: string }) {
  const { sections, waiting } = await readMenu();
  return <><Bar current={current} /><Side sections={sections} current={current} waiting={waiting} /></>;
}
