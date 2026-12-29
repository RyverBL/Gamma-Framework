import { useIdioma } from './Idioma';

/** Ilustração do veredito de uma publicação. */
export default function Celular() {
  const { t } = useIdioma();
  return (
    <figure className="palco">
      <img src="/celular.webp" alt={t.ilustracao} />
      <figcaption>{t.ilustracao}</figcaption>
    </figure>
  );
}
