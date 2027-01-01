import { Bar } from '@/portal/nav/bar';
import { Side } from '@/portal/nav/menu';
import { readMenu } from '@/portal/nav/read';

// What stands around every screen of the CMS. Payload has a place for each: `header` and `Nav`.

export const CmsBar = () => <Bar />;

export async function CmsSide() {
  const { sections, waiting } = await readMenu();
  return <Side sections={sections} waiting={waiting} />;
}
