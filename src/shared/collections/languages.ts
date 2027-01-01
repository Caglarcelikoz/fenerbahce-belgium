import type { Field } from 'payload';

type Entity = { fields: Field[] };
const translated = (fields: Field[]): boolean =>
  fields.some((field) => ('localized' in field && field.localized) || ('fields' in field && translated(field.fields)) || ('tabs' in field && field.tabs.some((tab) => translated(tab.fields))));

/** Buttons for the language above the fields of everything that is translated. Payload's own choice, top right, is easy to miss. */
export function withLanguages<Kind extends Entity>(entity: Kind): Kind {
  if (!translated(entity.fields)) return entity;
  const stated = entity.fields.some((field) => 'name' in field && field.name === 'state' && 'localized' in field && field.localized);
  const buttons: Field = {
    name: 'languages', label: 'Diller', type: 'ui',
    admin: { disableListColumn: !stated, components: { Field: { path: '/portal/cms/languages#Languages', clientProps: { stated } }, ...(stated && { Cell: '/portal/cms/cells#LanguagesCell' }) } },
  };
  return { ...entity, fields: [buttons, ...entity.fields] };
}
