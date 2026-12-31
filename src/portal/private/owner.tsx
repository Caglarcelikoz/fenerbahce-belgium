import { type Owner, recordOf } from '@/shared/owner';

/** Says in a form whose photo or document it is about. The server looks again whether that exists. */
export function OwnerFields({ owner }: { owner: Owner }) {
  const { collection, record } = recordOf(owner);
  return <><input type="hidden" name="about" value={collection} /><input type="hidden" name="id" value={record} /></>;
}

export const pageOf = (owner: Owner) => ('member' in owner ? `/uyeler/${owner.member}` : `/basvurular/${owner.application}`);
