import Header from '../components/Header';
import './globals.css';

export const metadata = { title: 'Gamma', description: 'Protótipo de um framework de mitigação de deepfakes.' };

// aplica o tema antes da primeira pintura, para a tela não piscar
const tema = `try{var t=localStorage.getItem('tema')||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');document.documentElement.dataset.theme=t}catch(e){}`;

export default function Layout({ children }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: tema }} />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600&display=swap" />
      </head>
      <body>
        <Header />
        {children}
      </body>
    </html>
  );
}
