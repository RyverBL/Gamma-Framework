import Footer from '../components/Footer';
import Header from '../components/Header';
import Idioma from '../components/Idioma';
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
        <Idioma>
          <Header />
          {children}
          <Footer />
        </Idioma>
      </body>
    </html>
  );
}
