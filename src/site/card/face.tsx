import Image from 'next/image';
import logo from '../../../public/logo.svg';

type Props = { name: string; number: string; until: string | null; words: { number: string; until: string } };

/** The card as it looks printed (design A). A picture only: the QR code and the live status are on a page of their own. */
export const Face = ({ name, number, until, words }: Props) => (
  <div className="relative flex aspect-[1.586] w-full max-w-90 flex-col overflow-hidden rounded-2xl bg-navy text-white shadow-[0_14px_30px_rgb(7_19_47/.3)]">
    <div className="h-[44%] flex-none bg-[repeating-linear-gradient(90deg,var(--yellow)_0_14.285%,var(--navy)_14.285%_28.57%)]" aria-hidden />
    <Image src={logo} width={86} height={86} alt="" className="absolute top-[24%] right-4.5" loading="eager" />
    <div className="flex flex-1 flex-col justify-between gap-1 px-5 py-3.5">
      <b className="line-clamp-2 pr-22 font-display text-[27px]/[1.1] font-extrabold wrap-anywhere">{name}</b>
      <dl className="flex gap-8">
        <div><dt className="text-xs">{words.number}</dt><dd className="font-semibold tabular-nums">{number || '–'}</dd></div>
        {until && <div><dt className="text-xs">{words.until}</dt><dd className="font-semibold tabular-nums">{until}</dd></div>}
      </dl>
    </div>
  </div>
);
