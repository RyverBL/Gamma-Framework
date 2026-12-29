# Simulação Gamma

Prova de conceito de um framework de mitigação de deepfakes, formada por uma rede social simulada (Y), um gerador de imagens, um front e uma API. Este documento segue as camadas do rascunho do framework e indica o que o protótipo faz em cada uma.

Situação de cada item: **Implementado**, **Simplificado** (versão reduzida ou substituta) ou **Não implementado**.

## Arquitetura

| Pasta | Conteúdo | Onde roda |
|---|---|---|
| `frontend` | Next.js com início, `/rede` e `/gerador` | Vercel |
| `backend` | API em TypeScript (rede social e gerador) | Computador local, com Tailscale Funnel |
| `database` | `schema.sql`, `gerador.sql`, `cascata.sql` | Neon (PostgreSQL com pgvector) |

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

## Camadas do framework

### Transversal: garantias fundamentais (Simplificado)
A autoria fica em tabela separada, sem índice por usuário, e nunca é devolvida à rede social. O autor pode contestar o rótulo e casos ambíguos vão para uma pessoa. Não há controle de acesso por papéis no banco, e a imagem sem vínculo é enviada à Sightengine, uma empresa externa.

### 1. Governança
| Item | Situação | Como funciona |
|---|---|---|
| Limites legais | Simplificado | Regras fixas no código |
| Filtragem de dataset | Não implementado | O modelo de geração vem pronto |
| Guardrails de prompt | Simplificado | Lista em inglês e português, com reunião de letras soltas. Ainda contornável por paráfrases e troca de letras por números |
| Teste de modelo | Simplificado | `npm run testar-guardrails`, com casos fixos |

#### Palavras que bloqueiam a geração

Definidas em `REGRAS` (`backend/src/gerador.ts`). O pedido é recusado antes de chegar ao modelo e a recusa entra no log.

As regras estão em `backend/src/guardrails.ts`, em inglês e português, nas categorias conteúdo sexual, figuras públicas, fraude e violência. Acentos e maiúsculas são ignorados, e letras soltas ("n u d e") são reunidas. Pedidos como "pessoa sem roupa" ou "nud3" ainda passam.

#### Palavras que geram alerta na publicação

Definidas em `SENSIVEL` (`backend/src/index.ts`): `eleic*`, `voto`, `urna`, `vacina*`, `saude`, `surto`, `pix`, `investi*`, `urgente`, `golpe`.

O alerta só vale para a legenda de imagens identificadas como IA. O post passa a ter risco alto, com alcance limitado e revisão do moderador, sem ser recusado.

O asterisco indica que variações também contam (`eleic*` inclui "eleição" e "eleições"). Maiúsculas e acentos são ignorados.


### 2. Identificação
| Item | Situação | Como funciona |
|---|---|---|
| Watermarking invisível | Implementado com TrustMark Q | Código de 61 bits com correção BCH_5, registrado no C2PA como soft binding |
| C2PA | Implementado, com certificado de teste | Manifesto de criação com vínculo ao TrustMark, validação de qualquer arquivo e cadeia de edições na publicação. Distingue assinatura válida de emissor confiável (lista local), e o manifesto é recuperável pelo código do TrustMark em `/c2pa/manifestos/:codigo`. O certificado não está na lista oficial do C2PA. |
| Perceptual ID | Implementado | PDQ, o hash do Meta ThreatExchange, complementado por SSCD e ORB |
| Armazenamento | Simplificado | `gerador.midias` não permite alteração nem exclusão; `gerador.autoria` e `gerador.indice` não têm essa trava |

### 3. Mediação
| Item | Situação | Como funciona |
|---|---|---|
| Verificação de identificadores | Implementado | Sobre o arquivo original, antes da compressão |
| Análise de veracidade | Simplificado | Escore da Sightengine, usado quando não há vínculo com o registro |
| Análise de risco | Simplificado | IA com tema sensível na legenda é risco alto; IA sem esse tema, moderado; demais, baixo. Não considera o histórico da conta |
| Registro de circulação | Implementado | Log em JSON encadeado por SHA-256 |

O escore do detector nunca condena sozinho: acima de `LIMIAR`, o post recebe um alerta, fica retido e vai para revisão humana.

### 4. Controle
| Item | Situação | Como funciona |
|---|---|---|
| Rótulo de IA | Implementado | "Gerado por IA" na interface |
| Controle de alcance | Simplificado | Risco alto ou caso parcial fica visível só para o autor e moderadores, e fora das hashtags em alta |
| Varredura algorítmica | Não implementado | Posts já publicados não são reavaliados |

### 5. Resposta
| Item | Situação | Como funciona |
|---|---|---|
| Canal de denúncia | Implementado | Botões Denunciar e Contestar |
| Revisão humana | Simplificado | Moderador mantém ou remove, sem mapas de calor |
| Bloqueio de reupload | Implementado | A imagem removida entra no índice e é buscada pela mesma cascata |
| Cofre forense | Simplificado | Tabela sem alteração nem exclusão. Guarda o arquivo bruto, inclusive metadados, e não é WORM. O bruto de cada post fica em `originais` enquanto o post existir |

### 6. Responsabilidade
| Item | Situação | Como funciona |
|---|---|---|
| Relatório de transparência | Simplificado | `/transparencia` mostra contagem de eventos e a integridade do log |
| API de interoperabilidade | Não implementado | Há uma única plataforma |
| Cold storage de auditoria | Simplificado | O mesmo log do banco, com cadeia de hashes em vez de árvore de Merkle e sem política de retenção |

## Pré-requisitos

Node.js 22 ou superior, Git (com Git Bash) e Tailscale.

## Configuração

### 1. Banco (Neon)
No SQL Editor, rode `database/schema.sql` depois `database/gerador.sql` e `database/cascata.sql` `database/procedencia.sql` e `database/originais.sql`.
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

Repita a correção sempre que um `npm install` trouxer o erro de volta.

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
5. Gere outra imagem, recorte uma parte e publique: deve ir para Moderação.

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
| `POST /framework/v1/avaliar` | `{ "texto": "...", "img": "data:image/..." }` | `publicar`, `motivo` ou `ia`, `score`, `retido`, `procedencia`, `imagem` |
| `POST /framework/v1/revisar` | `{ "decisao": "manter" ou "remover", "img": "arquivo original", "ia": true }` | `score` |

A rede guarda contas, posts e o arquivo original enquanto o post existir.
