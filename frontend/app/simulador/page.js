'use client';
import Link from 'next/link';
import Tutorial from '../../components/Tutorial';
import Icone from '../../components/Icone';
import { useIdioma } from '../../components/Idioma';

const textos = {
  pt: { titulo: 'Escolha um simulador', sub: 'Crie uma imagem com IA e veja o que acontece quando ela chega à rede social.', abrir: 'Abrir',
    rede: ['Rede social Y', 'Publique, interaja e modere. Cada imagem é verificada antes de circular.'],
    banco: ['Banco de dados', 'Veja o que o framework guarda: identificadores, circulação, cofre e auditoria.'],
    gama: ['Gammagram', 'Compartilhe fotos, curta e comente. Toda foto é verificada antes de circular.'],
    gerador: ['Gerador de imagens', 'Descreva uma cena e receba uma imagem com marca d’água e credenciais de origem.'] },
  en: { titulo: 'Choose a simulator', sub: 'Create an AI image and see what happens when it reaches the social network.', abrir: 'Open',
    rede: ['Y social network', 'Post, interact and moderate. Every image is checked before it spreads.'],
    banco: ['Database', 'See what the framework keeps: identifiers, circulation, vault and audit.'],
    gama: ['Gammagram', 'Share photos, like and comment. Every photo is checked before it spreads.'],
    gerador: ['Image generator', 'Describe a scene and get an image with a watermark and provenance credentials.'] },
  es: { titulo: 'Elija un simulador', sub: 'Cree una imagen con IA y vea qué pasa cuando llega a la red social.', abrir: 'Abrir',
    rede: ['Red social Y', 'Publique, interactúe y modere. Cada imagen se verifica antes de circular.'],
    banco: ['Base de datos', 'Vea lo que guarda el framework: identificadores, circulación, bóveda y auditoría.'],
    gama: ['Gammagram', 'Comparta fotos, dé me gusta y comente. Cada foto se verifica antes de circular.'],
    gerador: ['Generador de imágenes', 'Describa una escena y reciba una imagen con marca de agua y credenciales de origen.'] },
};

export default function Simulador() {
  const { lingua } = useIdioma();
  const t = textos[lingua];
  const cartao = (href, figura, [nome, descricao]) => (
    <Link className="escolha" href={href}>
      <span className="figura">{figura}</span>
      <h2>{nome}</h2>
      <p>{descricao}</p>
      <span className="abrir">{t.abrir} →</span>
    </Link>
  );

  return (
    <main className="escolhas">
      <Tutorial />
      <h1>{t.titulo}</h1>
      <p>{t.sub}</p>
      <div>
        {cartao('/gerador', <Icone nome="gerar" />, t.gerador)}
        {cartao('/rede', <img src="/logo-y.png" alt="" />, t.rede)}
        {cartao('/gammagram', <img src="/logo-gammagram.png" alt="" />, t.gama)}
        {cartao('/banco', <Icone nome="banco" />, t.banco)}
      </div>
    </main>
  );
}
