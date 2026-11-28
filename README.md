<p align="center">
  <img src="brand/svg/logo-horizontal-on-green.svg" alt="Harmonia Logo" width="460" />
</p>

<p align="center">
  <strong>Sincronização inteligente e bidirecional de playlists entre serviços de streaming, com matching multi-fator e processamento em background.</strong>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-green.svg" alt="MIT License" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.0-blue.svg" alt="TypeScript" /></a>
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-16-black.svg" alt="Next.js" /></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-22+-green.svg" alt="Node.js" /></a>
  <a href="#"><img src="https://img.shields.io/badge/Tests-212%20passed-brightgreen.svg" alt="Tests" /></a>
</p>

---

## Visão Geral

**Harmonia.io** é uma plataforma open-source e auto-hospedável para sincronização agnóstica de playlists musicais entre diferentes serviços de streaming. O projeto prioriza privacidade, arquitetura extensível, processamento assíncrono via filas e uma interface moderna.

### Principais Funcionalidades

- **Sincronização Unidirecional e Bidirecional**: Sincronize de YouTube para Spotify ou bidirecionalmente mantendo os catálogos alinhados.
- **Engine Extensível de Streaming**: Interface unificada `IMusicPlatformClient` e registry dinâmico preparado para YouTube Music, Spotify, Apple Music, Deezer e Tidal.
- **Matching Multi-fator**: Algoritmo agnóstico com pontuação ponderada por títulos, artistas e tolerância de duração.
- **Modelagem Relacional de Plataformas**: Mapeamento desacoplado no Prisma (`TrackPlatformMapping`, `PlaylistPlatformMapping`) para suportar novos provedores sem alterações de schema destrutivas.
- **Filas Assíncronas**: Processamento distribuído com BullMQ + Redis com retries e monitoramento.
- **Clean Architecture**: Separação estrita de camadas, controllers em `presentation/` e injeção de dependências padronizada com factories e container.
- **Testes Automatizados**: Cobertura com mais de 210 testes unitários e de integração utilizando Fluent Data Builders.

---

## Arquitetura

```
harmonia.io/
├── apps/
│   ├── api/                      # Backend (Express + TypeScript)
│   │   ├── src/
│   │   │   ├── application/      # Use cases e ports (IMusicPlatformClient, repositórios)
│   │   │   ├── domain/           # Entidades, value objects e serviços (MusicMatchingService)
│   │   │   ├── infrastructure/   # Implementações (DB Prisma, streaming clients, BullMQ)
│   │   │   ├── presentation/     # Controllers HTTP e views
│   │   │   └── main/             # Factories, container e entry points (server + worker)
│   │   └── docker-compose.yml    # PostgreSQL + Redis
│   │
│   └── web/                      # Frontend (Next.js 16 + Tailwind CSS v4 + shadcn/ui)
│       ├── app/                  # App Router
│       ├── components/           # Componentes visuais
│       └── hooks/                # Hooks customizados
│
├── packages/
│   ├── shared/                   # Tipos unificados, schemas Zod e enums
│   ├── database/                 # Prisma schema e migrations
│   ├── ui/                       # Componentes de marca e tokens
│   └── config-*                  # Configurações compartilhadas
│
└── turbo.json                    # Pipeline do Turborepo
```

---

## Como Rodar

### Pré-requisitos

- Node.js >= 20.0.0
- Docker e Docker Compose
- npm >= 9.0.0

### Inicialização Rápida

```bash
# 1. Clone o repositório
git clone https://github.com/thiagoDOTjpeg/harmonia.io.git
cd harmonia.io

# 2. Instale as dependências
npm install

# 3. Configure as variáveis de ambiente
cp .env.example .env

# 4. Inicie o PostgreSQL e Redis
cd apps/api && docker compose up -d && cd ../..

# 5. Aplique as migrations no banco
npm run db:generate && npm run db:push

# 6. Inicie a aplicação e o worker
npm run dev
```

- **Web**: [http://localhost:3001](http://localhost:3001)
- **API**: [http://localhost:3000](http://localhost:3000)

---

## Scripts

```bash
# Desenvolvimento
npm run dev              # Inicia Web e API em paralelo
npm run dev:api          # Inicia apenas a API
npm run dev:web          # Inicia apenas o Web App
npm run worker           # Inicia o worker de filas do BullMQ

# Testes
npm test                 # Executa os testes do monorepo
npm --prefix apps/api test  # Suite completa de testes da API (212 testes)

# Build
npm run build            # Build de todas as aplicações e pacotes

# Banco de Dados
npm run db:generate      # Gera o client do Prisma
npm run db:push          # Sincroniza o schema com o banco
npm run db:migrate       # Aplica migrations do Prisma
```

---

## Contribuindo

Contribuições são bem-vindas! Ao abrir Pull Requests, siga o padrão [Conventional Commits](https://www.conventionalcommits.org/):

```text
feat(api): adiciona novo client de streaming
refactor(api): reorganiza camada de presentation
test(api): adiciona testes unitarios de use case
fix(web): corrige renderizacao da fila de sincronizacao
```

---

## Licença

Distribuído sob a licença **MIT**. Veja [LICENSE](LICENSE) para mais detalhes.
