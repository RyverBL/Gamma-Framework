# Simulação Gamma

Protótipo acadêmico de um framework de mitigação de deepfakes: uma rede social (mock) e um gerador de imagens, com um front e uma API.

## Arquitetura

| Pasta | Conteúdo | Onde roda |
|---|---|---|
| `frontend` | Next.js: início, `/rede` e `/gerador` | Vercel |
| `backend` | API em TypeScript (rede social e gerador) | PC + Tailscale Funnel |
| `database` | `schema.sql` e `gerador.sql` | Neon |

Serviços externos: Cloudflare Workers AI (geração) e Sightengine (detecção).
O TrustMark não coube nos 512 MB do plano gratuito do Render, por isso a API roda localmente.

## Regras para publicar imagens

| Situação | Resultado |
|---|---|
| Bloqueada pela moderação | Recusada |
| C2PA íntegro e registrado | Publica como "Gerado por IA" |
| C2PA ausente ou inválido, com TrustMark e PDQ do mesmo registro | Publica como "Gerado por IA" |
| Só TrustMark ou só correspondência visual | Retida para revisão humana |
| Sem identificadores e detectada como artificial | Recusada |
| Sem identificadores e considerada natural | Publica |

## Busca em cascata

1. C2PA e TrustMark (consulta direta).
2. PDQ em índice de Hamming.
3. SSCD em índice vetorial (pgvector), para selecionar até 5 candidatos.
4. ORB com verificação geométrica, só nos candidatos.
5. Revisão humana quando há apenas o TrustMark ou apenas a correspondência visual.

O modelo SSCD (cerca de 98 MB, exportação de terceiros em ONNX, hash conferido) é baixado no primeiro uso.

## Pré-requisitos

Node.js 22 ou superior, Git (com Git Bash) e Tailscale.

## Configuração

### 1. Banco (Neon)
No SQL Editor, rode `database/schema.sql` depois `database/gerador.sql` e `database/cascata.sql`.
Se já existir uma versão antiga do gerador, rode antes `drop schema gerador cascade; delete from bloqueio;` (apaga o registro de imagens e a lista de bloqueio).

### 2. `backend/.env`

```
DATABASE_URL=connection string do Neon
SECRET=texto longo e aleatório
FRONT_URL=https://seu-projeto.vercel.app
CF_ACCOUNT_ID=Account ID da Cloudflare (não é uma URL)
CF_API_TOKEN=token de Workers AI
SIGHTENGINE_USER=api user
SIGHTENGINE_SECRET=api secret
LIMIAR=0.5
C2PA_CERT=gerado por certificado.sh
C2PA_KEY=gerado por certificado.sh
```

Para o certificado de teste, rode `bash backend/certificado.sh` no Git Bash.
**Nunca envie o `.env` ao GitHub nem cole seu conteúdo em conversas.**

### 3. API

```
cd backend
npm install
npm run dev
```

Espere por `API no ar` e mantenha a janela aberta.

### 4. Link público (Tailscale Funnel)

```
tailscale funnel --bg 8000
```

Teste `https://SEU-ENDERECO.ts.net/transparencia`. Para desligar: `tailscale funnel reset`.

### 5. Front (Vercel)
Root Directory `frontend` e variável `NEXT_PUBLIC_API_URL` com o endereço do Funnel, **sem barra no final**. Depois de mudar a variável, faça Redeploy.

### 6. Moderador
Crie uma conta no site e rode no Neon:

```sql
update usuarios set moderador=true where nome='seu_usuario';
```

## Problemas comuns

### Windows: `ERR_DLOPEN_FAILED` (erro 193) no C2PA
O pacote vem com o componente de Linux. Se a instalação não o trocar, rode no PowerShell, dentro de `backend`, com a API parada:

```powershell
Invoke-WebRequest -Uri "https://github.com/contentauth/c2pa-js/releases/download/%40contentauth%2Fc2pa-node%400.12.5/c2pa-node_x86_64-pc-windows-msvc-v0.12.5.zip" -OutFile c2pa.zip
Expand-Archive -Path c2pa.zip -DestinationPath node_modules\@contentauth\c2pa-node\dist -Force
Remove-Item c2pa.zip
```

### Outros

| Sintoma | Verificar |
|---|---|
| "API indisponível" | API e Funnel ligados; `NEXT_PUBLIC_API_URL` |
| Erro de CORS | `FRONT_URL` igual ao endereço do site, sem barra |
| "Gerador indisponível" | Erro completo no terminal da API |
| Mudou o `.env` | Reinicie a API |

## Roteiro de teste
1. Gere `a flooded city street` e baixe a imagem.
2. Publique com o texto "urgente, eleição": deve sair rotulada e com alcance limitado.
3. Em Moderação, remova o post e reenvie a imagem: deve ser bloqueada.
4. Publique uma foto sua: deve passar.

## Limitações
- O certificado C2PA é de teste, sem emissor confiável.
- Do Meta ThreatExchange é usado o hash PDQ (8 variantes dihedral, recorte de margens lisas e qualidade mínima 50), sem conexão com a rede de compartilhamento. Imagens quase lisas não são comparadas por hash.
- Aceitar C2PA inválido permite edições que preservem a marca e o hash.
- O detector pode errar, e o framework recomenda que o escore não condene sozinho.
- O filtro de prompts é uma lista de palavras, o cofre não é WORM e não há limite de tentativas de login.
- Gerador e rede social são módulos da mesma aplicação.
