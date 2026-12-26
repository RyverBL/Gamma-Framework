# Y + Gerador
- Neon: rode `database/schema.sql` e depois `database/gerador.sql`.
- Render (`backend`, Node): Build `npm install --include=dev && npm run build`, Start `npm start`.
  Variáveis: DATABASE_URL, SECRET, FRONT_URL, CF_ACCOUNT_ID, CF_API_TOKEN, SIGHTENGINE_USER, SIGHTENGINE_SECRET, LIMIAR, C2PA_CERT, C2PA_KEY (rode `bash backend/certificado.sh`). Requer Node 22 ou superior.
- Vercel (`frontend`): NEXT_PUBLIC_API_URL.
- Local: `npm install && npm run dev` em `backend` e em `frontend`.
