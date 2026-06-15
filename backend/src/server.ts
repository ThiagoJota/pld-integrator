import Fastify from 'fastify'
import cors from '@fastify/cors'
import fastifyStatic from '@fastify/static'
import fs from 'fs'
import path from 'path'
import { env } from './config/env'
import { tenantRoutes } from './routes/tenants'
import { viewRoutes } from './routes/views'
import { fileIntegrationRoutes } from './routes/fileIntegrations'
import { executionRoutes } from './routes/executions'
import { webhookRoutes } from './routes/webhook'
import { scheduleRoutes } from './routes/schedules'
import { reloadSchedules } from './services/scheduler'
import { seedDatabase } from './setup/devSeed'

const app = Fastify({ logger: { level: env.NODE_ENV === 'production' ? 'info' : 'debug' } })

app.register(cors, { origin: env.CORS_ORIGIN })

app.get('/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }))

app.register(tenantRoutes, { prefix: '/api' })
app.register(viewRoutes, { prefix: '/api' })
app.register(fileIntegrationRoutes, { prefix: '/api' })
app.register(executionRoutes, { prefix: '/api' })
app.register(webhookRoutes, { prefix: '/api' })
app.register(scheduleRoutes, { prefix: '/api' })

// Em deploy de serviço único, o backend também serve o frontend estático
// (pasta ./public, gerada no build do Docker). Em dev local, a pasta não existe
// e o frontend roda no Vite (:5173).
const publicDir = path.join(process.cwd(), 'public')
if (fs.existsSync(publicDir)) {
  app.register(fastifyStatic, { root: publicDir, prefix: '/' })
  // SPA fallback: rotas que não são /api caem no index.html.
  app.setNotFoundHandler((req, reply) => {
    if (req.raw.url?.startsWith('/api')) {
      return reply.status(404).send({ message: 'Not found' })
    }
    return reply.sendFile('index.html')
  })
}

app.setErrorHandler((error, req, reply) => {
  app.log.error(error)
  if (error.name === 'ZodError') {
    return reply.status(400).send({ message: 'Validation error', issues: error.message })
  }
  // Prisma: violação de constraint única
  if ((error as any).code === 'P2002') {
    const fields = (error as any).meta?.target
    const campos = Array.isArray(fields) ? fields.join(', ') : 'campo único'
    return reply.status(409).send({ message: `Registro já existe (${campos})` })
  }
  reply.status(error.statusCode ?? 500).send({ message: error.message })
})

app.listen({ port: env.PORT, host: '0.0.0.0' }, async (err) => {
  if (err) {
    app.log.error(err)
    process.exit(1)
  }

  // Setup automático: insere tenants + catálogo + exemplos (idempotente).
  // Sempre em desenvolvimento; em outros ambientes, só quando SEED_ON_BOOT=true.
  if (env.NODE_ENV === 'development' || env.SEED_ON_BOOT === 'true') {
    try {
      const c = await seedDatabase()
      app.log.info(
        `[setup-dev] base alimentada: ${c.tenants} tenants + ${c.views} views + ${c.integrations} integrações + ${c.schedules} agendamentos + ${c.executions} execuções`
      )
    } catch (e) {
      app.log.error({ err: e }, '[setup-dev] falha ao alimentar a base')
    }
  }

  try {
    await reloadSchedules()
  } catch (e) {
    app.log.error({ err: e }, 'Falha ao carregar agendamentos')
  }
})
