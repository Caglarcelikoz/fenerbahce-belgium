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
          <p className="muted">Kim neyi görür, kim neyi değiştirir. Yönetici her şeyi değiştirebilir; bu rol sabittir.</p>
        </div>
        <section className="card">
          <Form action={levelsStep} button="Kaydet" readOnly={!mayEdit}>
            <table className="levels">
              <thead><tr><th scope="col">Bölüm</th>{EDITABLE_ROLES.map((role) => <th key={role} scope="col">{ROLES[role]}</th>)}</tr></thead>
              <tbody>
                {AREA_NAMES.map((area) => (
                  <tr key={area}>
                    <th scope="row">{AREAS[area]}</th>
                    {EDITABLE_ROLES.map((role) => (
                      <td key={role} data-role={ROLES[role]}>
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
          <p className="muted">Kimlik belgelerinde &quot;Görür&quot; yalnızca belgenin var olduğunu gösterir. Kullanıcıları ve rolleri yalnızca yöneticiler değiştirebilir.</p>
        </section>
      </main>
    </>
  );
}
