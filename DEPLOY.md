# Deploy — Ambiente de teste/demo (Docker Compose)

Sobe o Eguardian Integration Hub completo (Postgres + backend + frontend) em uma
única VM, para o time testar pela URL. Modo **funcional/demo**: sem AWS/SFTP reais;
a base já vem populada com catálogo de views, tenants e exemplos.

## Pré-requisitos na VM

- Docker + Docker Compose (`docker compose version` deve funcionar)
- Portas: **8080** liberada no security group/firewall (frontend)

## Subir

```bash
# 1. Copiar o projeto para a VM (git clone ou scp da pasta eguardian-integration)
cd eguardian-integration

# 2. (opcional) ajustar variáveis
cp .env.example .env   # edite se quiser outra porta/senha

# 3. Build + subir
docker compose up -d --build

# 4. Acompanhar
docker compose logs -f backend   # procure por "[setup-dev] base alimentada"
```

Acesse: **http://<IP-da-VM>:8080**

## O que sobe

| Serviço | Porta | Papel |
|---|---|---|
| `web` (Nginx) | 8080 (pública) | Serve o React e faz proxy de `/api` → backend |
| `backend` (Fastify) | interna 3001 | API + scheduler; aplica o schema e popula a base no boot |
| `postgres` | interna 5432 | Banco (volume `postgres_data`) |

O backend aplica o schema com `prisma db push` (schema Postgres) e, como
`SEED_ON_BOOT=true`, alimenta a base de forma idempotente a cada subida.

## Operação

```bash
docker compose ps                 # status
docker compose logs -f backend    # logs do backend
docker compose restart backend    # reiniciar
docker compose down               # parar (mantém o volume do banco)
docker compose down -v            # parar e APAGAR o banco
```

## Limitações do modo demo

- **Sem AWS/SFTP reais**: a transferência de arquivos e o botão "Testar conexão"
  vão falhar de propósito (sem credenciais/Secrets Manager) — é o comportamento
  esperado neste ambiente. Toda a UI, cadastros, catálogo, integrações,
  agendamentos e o histórico de exemplo funcionam normalmente.
- Os agendamentos ativos de exemplo disparam execuções que, sem S3, terminam em
  erro (registros inofensivos no histórico).

## Ligar integração real depois (opcional)

Para um ambiente que conecta de verdade ao S3/Secrets/SFTP:

1. Rodar o backend numa máquina com **IAM role** (ou `AWS_ACCESS_KEY_ID`/
   `AWS_SECRET_ACCESS_KEY`) com acesso a S3 + Secrets Manager.
2. Setar `S3_BUCKET_NAME`, `S3_VIEWS_PREFIX` reais e garantir rota de rede até o
   SFTP do eGuardian.
3. Cadastrar os tenants com o `sftpSecretArn` real e validar pelo "Testar conexão".
