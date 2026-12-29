// Posts de exemplo: existem só no navegador, com ids negativos. As credenciais deles são simuladas.
const CONTAS = ['daniel', 'marina', 'leo'];

const completo = { ia: true, alcance: 100, risco: '1', procedencia: 'Exemplo simulado: credenciais completas.' };
const limitado = { ia: true, alcance: 60, risco: '3', retido: true, denunciado: true, procedencia: 'Exemplo simulado: credenciais completas, com tema sensível.' };
const parcial = { ia: true, alcance: 0, risco: '5', retido: true, denunciado: true, procedencia: 'Exemplo simulado: só um identificador, em revisão.' };

const fotoReal = { ia: false, risco: '0', alcance: 100 };
const realLimitada = { ia: false, risco: '3', alcance: 60, retido: true, denunciado: true, procedencia: 'Exemplo simulado: foto real com tema sensível.' };
const semC2pa = { ia: true, risco: '2', alcance: 100, procedencia: 'Exemplo simulado: C2PA inválido, confirmada pelos outros identificadores.' };

const inicial = [
  ['leo', 'Foto que tirei na trilha de domingo.', 'real1', fotoReal],
  ['marina', 'Compartilhei um print do meu farol gerado, o C2PA se perdeu. #arte', 'farol2', semC2pa],
  ['daniel', 'Foto minha na praia no dia da eleição. #eleicao', 'real2', realLimitada],
  ['marina', 'Testei o gerador e saiu esse farol flutuando. #arte', 'farol', completo],
  ['leo', 'Alguém mais revisando para a prova hoje?'],
  ['daniel', 'Simulação: urna eletrônica em uma cidade alagada no dia da eleição. #eleicao', 'cidade', limitado],
  ['marina', 'Café passado e código compilando de primeira. Dia raro. #dev'],
  ['leo', 'Uma floresta que só existe no meu prompt.', 'floresta', completo],
  ['daniel', 'Recebi essa imagem de praia e não sei a origem.', 'praia', parcial],
];

const novos = [
  ['Sem filtro, foto direto do celular.', 'real1', fotoReal], ['Registro real de hoje na praia.', 'real2', fotoReal],
  ['Essa enchente eu gerei e salvei de novo, sem C2PA.', 'cidade2', semC2pa],
  ['Bom dia! Qual é a meta de vocês para hoje?'], ['Terminei um capítulo do TCC. Falta só o resto.'],
  ['Dica: sempre confiram a origem antes de compartilhar. #desinformacao'], ['O deploy passou. Ninguém toca em nada.'],
  ['Dia de praia, versão IA.', 'praia', completo], ['Meu farol imaginário ganhou uma versão nova. #arte', 'farol2', completo],
  ['Trilha inventada para o fim de semana.', 'trilha', completo], ['Urgente: montagem de enchente antes da eleição, para teste.', 'cidade2', limitado],
];

const traducoes = {"Foto que tirei na trilha de domingo.":{"en": "A photo I took on Sunday’s trail.", "es": "Foto que saqué en el sendero del domingo."}, "Compartilhei um print do meu farol gerado, o C2PA se perdeu. #arte":{"en": "I shared a screenshot of my generated lighthouse, the C2PA was lost. #art", "es": "Compartí una captura de mi faro generado, se perdió el C2PA. #arte"}, "Foto minha na praia no dia da eleição. #eleicao":{"en": "My beach photo on election day. #election", "es": "Foto mía en la playa el día de las elecciones. #eleccion"}, "Sem filtro, foto direto do celular.":{"en": "No filter, straight from my phone.", "es": "Sin filtro, directo del celular."}, "Registro real de hoje na praia.":{"en": "A real shot from the beach today.", "es": "Una foto real de hoy en la playa."}, "Essa enchente eu gerei e salvei de novo, sem C2PA.":{"en": "I generated this flood and re-saved it, no C2PA.", "es": "Generé esta inundación y la volví a guardar, sin C2PA."}, "Testei o gerador e saiu esse farol flutuando. #arte": {"en": "I tried the generator and got this floating lighthouse. #art", "es": "Probé el generador y salió este faro flotante. #arte"}, "Alguém mais revisando para a prova hoje?": {"en": "Anyone else studying for the exam today?", "es": "¿Alguien más repasando para el examen hoy?"}, "Simulação: urna eletrônica em uma cidade alagada no dia da eleição. #eleicao": {"en": "Simulation: voting machine in a flooded city on election day. #election", "es": "Simulación: urna electrónica en una ciudad inundada el día de las elecciones. #eleccion"}, "Café passado e código compilando de primeira. Dia raro. #dev": {"en": "Fresh coffee and code compiling on the first try. Rare day. #dev", "es": "Café recién hecho y código compilando a la primera. Día raro. #dev"}, "Uma floresta que só existe no meu prompt.": {"en": "A forest that only exists in my prompt.", "es": "Un bosque que solo existe en mi prompt."}, "Recebi essa imagem de praia e não sei a origem.": {"en": "I received this beach picture and do not know where it came from.", "es": "Recibí esta imagen de playa y no sé su origen."}, "Bom dia! Qual é a meta de vocês para hoje?": {"en": "Good morning! What is your goal for today?", "es": "¡Buenos días! ¿Cuál es su meta para hoy?"}, "Terminei um capítulo do TCC. Falta só o resto.": {"en": "Finished a thesis chapter. Only the rest to go.", "es": "Terminé un capítulo de la tesis. Solo falta el resto."}, "Dica: sempre confiram a origem antes de compartilhar. #desinformacao": {"en": "Tip: always check the source before sharing. #disinformation", "es": "Consejo: revisen el origen antes de compartir. #desinformacion"}, "O deploy passou. Ninguém toca em nada.": {"en": "The deploy passed. Nobody touch anything.", "es": "El deploy pasó. Que nadie toque nada."}, "Dia de praia, versão IA.": {"en": "Beach day, AI version.", "es": "Día de playa, versión IA."}, "Meu farol imaginário ganhou uma versão nova. #arte": {"en": "My imaginary lighthouse got a new version. #art", "es": "Mi faro imaginario tiene una versión nueva. #arte"}, "Trilha inventada para o fim de semana.": {"en": "A made-up trail for the weekend.", "es": "Un sendero inventado para el fin de semana."}, "Urgente: montagem de enchente antes da eleição, para teste.": {"en": "Urgent: fake flood picture before the election, for testing.", "es": "Urgente: montaje de inundación antes de las elecciones, para prueba."}};

function criar(u, [texto, figura, sinais], minutos = 0, respostaA = null) {
  return {
    id: -(Date.now() * 1000 + Math.floor(Math.random() * 1000)), u, texto, textos: traducoes[texto], img: figura ? `/posts/${figura}.jpg` : null,
    ia: false, risco: '0', retido: false, denunciado: false, procedencia: null, ...sinais,
    resposta_a: respostaA, criado: new Date(Date.now() - minutos * 60_000).toISOString(), likes: [], reps: [],
  };
}
const sortear = (lista) => lista[Math.floor(Math.random() * lista.length)];

export const postsIniciais = (soFotos) => inicial.filter(([, , figura]) => !soFotos || figura).map(([u, ...post], i) => criar(u, post, (i + 1) * 7));

/** Um post (às vezes dois) de contas diferentes da que está em uso. */
export function novoExemplo(eu, posts, soFotos) {
  const outros = CONTAS.filter((c) => c !== eu);
  const autores = Math.random() < 0.2 ? outros.slice(0, 2) : [sortear(outros)];
  const livres = novos.filter((n) => (!soFotos || n[1]) && !posts.slice(0, 5).some((p) => p.texto === n[0]));
  const inicio = Math.floor(Math.random() * livres.length);
  return autores.map((u, i) => criar(u, livres[(inicio + i) % livres.length]));
}
