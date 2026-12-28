function emAlta(posts) {
  const total = {};
  posts.filter((p) => !p.retido).forEach((p) =>
    (p.texto.match(/#[\p{L}\p{N}_]+/gu) ?? []).forEach((t) => (total[t] = (total[t] ?? 0) + 1)));
  return Object.entries(total).sort((a, b) => b[1] - a[1]).slice(0, 5);
}

import { useUI } from '../lib/ui';

export default function RightPanel({ topo, posts, pessoas, busca, onSearch, onFollow }) {
  const t = useUI();
  return (
    <aside className="right">
      {topo}
      <input id="q" placeholder={t.buscar} value={busca} onChange={(e) => onSearch(e.target.value)} />
      <div className="box">
        <h2>{t.alta}</h2>
        {emAlta(posts).map(([tag, n]) => (
          <div className="row" key={tag}>
            <button className="tag" onClick={() => onSearch(tag)}>{tag}</button>
            <span className="mute">{n}</span>
          </div>
        ))}
      </div>
      <div className="box">
        <h2>{t.pessoas}</h2>
        {pessoas.map((u) => (
          <div className="row" key={u.nome}>
            <span>@{u.nome}</span>
            <button onClick={() => onFollow(u.nome)}>{u.sigo ? t.deixar : t.seguir}</button>
          </div>
        ))}
      </div>
    </aside>
  );
}
