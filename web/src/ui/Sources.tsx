import { SOURCES, type SourceId } from '../../../engine/src/sources.ts';

/** "Brown & Burton (1978)" from a full citation. */
export function short(id: SourceId): string {
  const { cite } = SOURCES[id];
  const year = /\((\d{4})\)/.exec(cite);
  const authors = cite.slice(0, year?.index ?? cite.indexOf('. '));
  const people = [...authors.matchAll(/([^\s,&][^,&]*), \p{Lu}\./gu)].map((m) => m[1]!);
  const who = people.length > 2 ? `${people[0]} et al.` : people.length ? people.join(' & ') : authors.split(/, |\. /)[0]!.trim();
  return year ? `${who} (${year[1]})` : who;
}

export function Sources({ ids }: { ids: readonly SourceId[] }) {
  return (
    <span className="cites">
      {ids.map((id, i) => (
        <span key={id}>{i > 0 && ', '}<a href={SOURCES[id].url} title={SOURCES[id].cite}>{short(id)}</a></span>
      ))}
    </span>
  );
}
