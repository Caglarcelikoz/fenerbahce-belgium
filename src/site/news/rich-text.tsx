import Link from 'next/link';
import type { Language } from '@/shared/languages/languages';
import { type Node, tableOf, videoOf } from '@/shared/rich-text/nodes';
import { checkLink } from '@/shared/site-settings/links';
import type { ContentTexts } from '@/shared/site-settings/content-texts';
import { address } from '@/site/content';
import { Outside } from '@/site/outside/outside';
import { SitePhoto } from './photo';
import type { Photo } from './read';

type Props = { nodes: Node[]; photos: Record<string, Photo>; texts: ContentTexts; /** Of the page, for links to our own pages. */ language: Language };

const [BOLD, ITALIC, UNDERLINE] = [1, 2, 8];

function Words({ node }: { node: Node }) {
  const format = Number(node.format) || 0;
  let words: React.ReactNode = String(node.text ?? '');
  if (format & UNDERLINE) words = <u className="underline-offset-4">{words}</u>;
  if (format & ITALIC) words = <em>{words}</em>;
  if (format & BOLD) words = <strong className="font-semibold">{words}</strong>;
  return words;
}

function To({ link, language, className, children }: { link: unknown; language: Language; className?: string; children: React.ReactNode }) {
  if (checkLink(link) !== true) return children;
  const to = address(link as string, language);
  return to.startsWith('/') ? <Link href={to} prefetch={false} className={className}>{children}</Link> : <a href={to} className={className}>{children}</a>;
}

/** Shows what the editor can make and nothing else. Any part we do not know shows only its words. */
export function RichText({ nodes, ...rest }: Props) {
  return nodes.map((node, i) => <Part key={i} node={node} {...rest} />);
}

function Part({ node, ...rest }: Omit<Props, 'nodes'> & { node: Node }) {
  const { photos, texts, language } = rest;
  const fields = (node.fields ?? {}) as Record<string, unknown>;
  const inside = <RichText nodes={node.children ?? []} {...rest} />;
  switch (node.type) {
    case 'text': return <Words node={node} />;
    case 'linebreak': return <br />;
    case 'tab': return ' ';
    case 'paragraph': return node.children?.length ? <p>{inside}</p> : null;
    case 'heading': return node.tag === 'h1' || node.tag === 'h2' ? <h2 className="pt-3 font-display text-[34px]/[1.05] font-extrabold">{inside}</h2> : <h3 className="pt-2 text-[21px]/[1.3] font-semibold">{inside}</h3>;
    case 'quote': return <blockquote className="border-l-6 border-yellow py-1 pl-5 text-[21px]/normal font-semibold">{inside}</blockquote>;
    case 'list': return node.listType === 'number' ? <ol className="grid list-decimal gap-1.5 pl-6" start={Number(node.start) || 1}>{inside}</ol> : <ul className="grid list-disc gap-1.5 pl-6">{inside}</ul>;
    case 'listitem': return <li className={node.children?.[0]?.type === 'list' ? 'list-none' : ''}>{inside}</li>;
    case 'link': case 'autolink': return <To link={fields.url} language={language} className="font-semibold">{inside}</To>;
    case 'horizontalrule': return <hr className="my-2 border-t-2 border-navy/20" />;
    case 'upload': {
      const photo = photos[String(node.value)];
      return photo ? (
        <figure className="grid gap-2">
          <SitePhoto photo={photo} sizes="(min-width: 1080px) 640px, 92vw" className="h-auto max-h-[80svh] w-full rounded-xl object-cover" />
          {!!fields.caption && <figcaption className="text-sm">{String(fields.caption)}</figcaption>}
        </figure>
      ) : null;
    }
    case 'block': return <Extra fields={fields} texts={texts} language={language} />;
    default: return inside;
  }
}

function Extra({ fields, texts, language }: { fields: Record<string, unknown>; texts: ContentTexts; language: Language }) {
  const video = fields.blockType === 'video' && videoOf(fields.url);
  if (video) {
    const src = `https://www.youtube-nocookie.com/embed/${video}`;
    return <Outside company="youtube" src={src} pressedSrc={`${src}?autoplay=1`} title={String(fields.title ?? '')} open={texts.neVideo} note={texts.neVideoText} keep={texts.ouKeep} icon="play" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" className="min-h-70 sm:aspect-video" />;
  }
  if (fields.blockType === 'button') return <p><To link={fields.url} language={language} className="button text-center">{String(fields.label ?? '')}</To></p>;
  if (fields.blockType !== 'table') return null;
  const rows = tableOf(fields.cells);
  const [head, body] = fields.header ? [rows[0], rows.slice(1)] : [null, rows];
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={head?.join(', ') || 'Tablo'}>
      <table className="w-full [overflow-wrap:normal] border-t-2 border-navy text-left tabular-nums">
        {head && <thead><tr>{head.map((cell, i) => <th key={i} scope="col" className="border-b-2 border-navy py-2.5 pr-5 font-semibold">{cell}</th>)}</tr></thead>}
        <tbody>{body.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j} className="border-b border-navy/20 py-2.5 pr-5">{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
