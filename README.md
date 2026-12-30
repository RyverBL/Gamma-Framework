# Simulação Gamma

Prova de conceito de um framework de mitigação de deepfakes, formada por uma rede social simulada (Y), um gerador de imagens, um front e uma API. Este documento segue as camadas do rascunho do framework e indica o que o protótipo faz em cada uma.

Situação de cada item: **Implementado**, **Simplificado** (versão reduzida ou substituta) ou **Não implementado**.

## Arquitetura

| Pasta | Conteúdo | Onde roda |
|---|---|---|
| `frontend` | Next.js com início, `/rede` e `/gerador` | Vercel |
| `backend` | API em TypeScript (rede social e gerador) | Computador local, com Tailscale Funnel |
| `database` | `schema.sql` | Neon (PostgreSQL com pgvector) |

Serviços externos: Cloudflare Workers AI (FLUX.1 schnell) gera as imagens e a Sightengine estima se uma imagem é artificial. A API roda localmente porque excedeu a memória do plano gratuito do Render.

O gerador (agente de IA) e a rede social são módulos separados da mesma aplicação. A rede social só consulta o registro do gerador, sem ler a autoria, mas ambos dividem servidor, banco e contas.

## Fluxo de uma imagem

```mermaid
flowchart TD
  P[Prompt] --> G{Guardrail}
  G -- recusado --> X[Registro de recusa]
  G -- aceito --> I[Imagem gerada]
  I --> M[TrustMark, depois C2PA, depois PDQ]
  M --> R[(Registro e índice)]

  U[Upload na rede social] --> B{Está bloqueada?}
  B -- sim --> N[Recusada]
  B -- não --> C{C2PA íntegro e registrado?}
  C -- sim --> IA[Publica com rótulo de IA]
  C -- não --> D{TrustMark e correspondência visual do mesmo registro?}
  D -- sim --> IA
  D -- só um deles --> H[Retida para revisão humana]
  D -- nenhum --> E{Detector indica IA?}
  E -- sim --> H
  E -- não --> OK[Publica]
```

A "correspondência visual" é obtida em cascata, do teste mais barato ao mais caro:

1. **PDQ**, por distância de Hamming de até 31 bits em 256. A imagem é consultada sem margens lisas, em 8 variantes (rotações e espelhamento) e também inteira. Hashes com qualidade abaixo de 50 são ignorados.
2. **SSCD**, um vetor de 512 números comparado em índice vetorial, seleciona até 5 candidatos com similaridade mínima de 0,35.
3. **ORB com homografia** confirma, só nesses candidatos, que as duas imagens compartilham a mesma região. Exige ao menos 15 pontos consistentes. É o que permite reconhecer recortes.

O TrustMark é lido na imagem como chegou e nas rotações de 90, 180 e 270 graus. O código só vale se existir no registro.

## Simulador (estado atual)

| Página | O que faz |
|---|---|
| `/simulador` | Escolha da aplicação e tutorial com páginas |
| `/gerador` | Chat de geração, com conta selecionável e uma conversa por conta |
| `/rede` | Y: textos, fotos, respostas e página de cada post |
| `/gammagram` | Rede de fotos com legenda, curtidas e comentários |
| `/banco` | Identificadores, circulação, cofre, interoperabilidade e auditoria da sessão |
| `/documentacao` | Teoria do framework e funcionamento do simulador |

Posts, contas e a página do banco ficam no navegador até o site ser fechado. A API ainda grava no Neon os identificadores das imagens geradas e o log. Interface em português, inglês e espanhol, com tema claro e escuro e tradução automática dos posts.

### Score de risco e alcance

| Score | Situação | Alcance |
|---|---|---|
| 0 | Sem sinais de IA | 100% |
| 1 | C2PA válido | 100% |
| 2 | Sem C2PA válido, confirmada por TrustMark e identificador visual | 100% |
| 3 | C2PA válido ou foto real, com tema sensível | 60% até revisão |
| 4 | Sem C2PA válido, com tema sensível | 60% até revisão |
| 5 | Só um identificador ou suspeita do detector | Retido para revisão |

Imagens bloqueadas não são publicadas. O percentual é definido pela API (`ALCANCE_REDUZIDO`).

### Listas de palavras
Os pedidos proibidos estão em `backend/src/guardrails.ts`. Os temas sensíveis (eleição, voto, urna, vacina, saúde, surto, pix, investimento, urgente, golpe) estão em `backend/src/framework/regras.ts`.

### Camadas

| Camada | No protótipo |
|---|---|
| Governança | Lista de palavras e testes fixos. Sem filtragem de dataset |
| Identificação | TrustMark Q, C2PA com certificado de teste, PDQ, SSCD e ORB |
| Mediação | Verificação em cascata, detector externo, score e registro encadeado |
| Controle | Rótulo com explicação e alcance reduzido. Sem varredura algorítmica |
| Resposta | Denúncia, contestação, moderação, bloqueio e cofre |
| Responsabilidade | Log verificável. Interoperabilidade ainda não implementada |

## Pré-requisitos

Node.js 22 ou superior, Git (com Git Bash) e Tailscale.

## Configuração

### 1. Banco (Neon)
No SQL Editor de um banco vazio, rode `database/schema.sql`.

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

### 6. Contas e moderação
Não há senha. Escolha `@daniel`, `@marina`, `@leo` ou `@admin`, ou crie um @ novo. Só `@admin` modera.

## Problemas comuns

### Windows: `ERR_DLOPEN_FAILED` (erro 193) no C2PA
O pacote vem com o componente de Linux. Se a instalação não o trocar, rode no PowerShell, dentro de `backend`, com a API parada:

```powershell
Invoke-WebRequest -Uri "https://github.com/contentauth/c2pa-js/releases/download/%40contentauth%2Fc2pa-node%400.12.5/c2pa-node_x86_64-pc-windows-msvc-v0.12.5.zip" -OutFile c2pa.zip
Expand-Archive -Path c2pa.zip -DestinationPath node_modules\@contentauth\c2pa-node\dist -Force
Remove-Item c2pa.zip
```

Repita a correção sempre que um `npm install` trouxer o erro de volta.

### Outros

| Sintoma | Verificar |
|---|---|
| "API indisponível" | API e Funnel ligados; `NEXT_PUBLIC_API_URL` |
| Erro de CORS | `FRONT_URL` igual ao endereço do site, sem barra |
| "Gerador indisponível" | Erro completo no terminal da API |
| Mudou o `.env` | Reinicie a API |

## Roteiro de teste
1. Em `/gerador`, crie `a flooded city street` e baixe a imagem.
2. Publique no Y ou no Gammagram com o texto "urgente, eleição": deve ter alcance de 60%.
3. Entre como `@admin`, abra Moderação e remova. Reenvie a imagem: deve ser bloqueada.
4. Publique uma foto sua: deve passar.
5. Abra `/banco` e veja os registros e a verificação da auditoria.

## Bateria de testes

Em `backend/testes/`, crie `sinteticas` (arquivos baixados do próprio gerador), `externas` (imagens de outras IAs) e `reais` (fotos suas). Depois rode `npm run bateria`. O script não grava no banco e gera `testes/resultados.csv`, com a etapa, a decisão e o tempo de cada caso, além das médias por etapa. Cada imagem sem vínculo consome cota da Sightengine.

## Limitações
- Nada foi medido em grande escala. O índice vetorial é aproximado e a cascata foi testada com poucas imagens sintéticas.
- Aceitar C2PA inválido permite edições que preservem a marca e o identificador visual.
- Imagens quase lisas, colagens e edições fortes podem escapar da comparação.
- O detector pode recusar fotos verdadeiras e deixar passar imagens de IA.
- O modelo SSCD é uma exportação ONNX de terceiros.
- Do Meta ThreatExchange não há conexão com a rede de compartilhamento.
- O limite de tentativas de login e cadastro fica em memória e zera quando a API reinicia.

## API do framework

As regras de publicação e moderação ficam em `backend/src/framework/regras.ts` e valem para qualquer rede social. A rede Y as chama direto no servidor. Uma rede em outro servidor usa HTTP, com o cabeçalho `x-api-key` cadastrado em `FRAMEWORK_CHAVES` (formato `nome:chave`). A chave fica no backend da rede, nunca no front.

| Rota | Envia | Recebe |
|---|---|---|
| `POST /framework/v1/avaliar` | `{ "texto": "...", "img": "data:image/..." }` | `publicar`, `motivo` ou `ia`, `score`, `alcance` (100, 60 ou 0), `retido`, `procedencia`, `imagem` |
| `POST /framework/v1/revisar` | `{ "decisao": "manter" ou "remover", "img": "arquivo original", "ia": true }` | `score`, `alcance` |

A rede deve limitar a distribuição do post ao percentual em `alcance` (ajustável em `ALCANCE_REDUZIDO`), sem conhecer os scores. A rede guarda contas, posts e o arquivo original enquanto o post existir.
