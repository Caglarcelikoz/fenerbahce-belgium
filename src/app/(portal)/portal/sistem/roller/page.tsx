import { Form } from '@/portal/form';
import { mayI, requireLevel, savedLevels } from '@/portal/session';
import { levelsStep } from '@/portal/system/actions';
import { Top } from '@/portal/top';
import { AREA_NAMES, AREAS, EDITABLE_ROLES, LEVEL_LABELS, levelsFor, ROLES } from '@/shared/roles/roles';

export const metadata = { title: 'Roller' };

export default async function RolesPage() {
  await requireLevel('system', 'view');
  const [levels, mayEdit] = [await savedLevels(), await mayI('system', 'edit')];
  return (
    <>
      <Top current="/sistem/roller" />
      <main className="page">
        <div>
          <h1>Roller ve yetkiler</h1>
          <p className="text-sm text-muted">Kim neyi görür, kim neyi değiştirir. Yönetici her şeyi değiştirebilir; bu rol sabittir.</p>
        </div>
        <section className="card">
          <Form action={levelsStep} button="Kaydet" readOnly={!mayEdit}>
            <table className="w-full">
              <thead className="max-sm:hidden"><tr><th scope="col" className="py-2 pr-3 text-left text-sm font-semibold">Bölüm</th>{EDITABLE_ROLES.map((role) => <th key={role} scope="col" className="px-3 py-2 text-left text-sm font-semibold">{ROLES[role]}</th>)}</tr></thead>
              <tbody>
                {AREA_NAMES.map((area) => (
                  <tr key={area} className="border-t border-line max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-3 max-sm:py-2.5">
                    <th scope="row" className="py-2 pr-3 text-left text-sm font-semibold max-sm:col-span-full max-sm:p-0 max-sm:pb-1.5">{AREAS[area]}</th>
                    {EDITABLE_ROLES.map((role) => (
                      <td key={role} data-role={ROLES[role]} className="w-[26%] py-1.5 pl-3 max-sm:w-auto max-sm:p-0 max-sm:before:block max-sm:before:text-xs max-sm:before:text-muted max-sm:before:content-[attr(data-role)]">
                        <select key={levels[role][area]} name={`${role}.${area}`} defaultValue={levels[role][area]} aria-label={`${ROLES[role]}: ${AREAS[area]}`}>
                          {levelsFor(area).map((level) => <option key={level} value={level}>{LEVEL_LABELS[level]}</option>)}
                        </select>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Form>
          <p className="text-sm text-muted">Kimlik belgelerinde &quot;Görür&quot; yalnızca belgenin var olduğunu gösterir; açmayı yalnızca yöneticiler yapabilir. Kullanıcıları ve rolleri yalnızca yöneticiler değiştirebilir.</p>
        </section>
      </main>
    </>
  );
}
