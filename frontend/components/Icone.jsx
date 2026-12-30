const desenhos = {
  banco: 'M12 3c4.400 0 8 1.300 8 3s-3.600 3-8 3-8-1.300-8-3 3.600-3 8-3zM4 6v12c0 1.700 3.600 3 8 3s8-1.300 8-3V6M4 12c0 1.700 3.600 3 8 3s8-1.300 8-3',
  novo: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 8v8M8 12h8',
  baixar: 'M12 4v11M7 10.500l5 5 5-5M5 20h14',
  enviar: 'M12 20V5M6 11l6-6 6 6',
  gerar: 'M10 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM18 3v4M16 5h4M19 16v4M17 18h4',
  inicio: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  seguindo: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 7M18 15a7 7 0 0 1 4 6',
  moderacao: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-5',
  trocar: 'M16 3l4 4-4 4M20 7H4M8 21l-4-4 4-4M4 17h16',
  responder: 'M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5z',
  repostar: 'M17 3l3 3-3 3M20 6H8a4 4 0 0 0-4 4v1M7 21l-3-3 3-3M4 18h12a4 4 0 0 0 4-4v-1',
  curtir: 'M12 20S4 15 4 9.5A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.500C20 15 12 20 12 20z',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7.500v.1',
  mais: 'M5 12h.1M12 12h.1M19 12h.1',
};

export default function Icone({ nome, cheio }) {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill={cheio ? 'currentColor' : 'none'} stroke="currentColor"
      strokeWidth={nome === 'mais' ? 3 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={desenhos[nome]} />
    </svg>
  );
}
