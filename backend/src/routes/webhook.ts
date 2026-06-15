import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import path from 'path'
import { TriggerType } from '../db-enums'
import { runTransfer } from '../services/orchestrator'
import { prisma } from '../services/prisma'
import { parseFileName } from '../services/fileNaming'

const s3EventSchema = z.object({
  Records: z.array(
    z.object({
      s3: z.object({
        bucket: z.object({ name: z.string() }),
        object: z.object({ key: z.string() }),
      }),
    })
  ),
})

export async function webhookRoutes(app: FastifyInstance) {
  app.post('/webhooks/s3-event', async (req, reply) => {
    const parsed = s3EventSchema.safeParse(req.body)
    if (!parsed.success) return reply.status(400).send({ message: 'Invalid S3 event payload' })

    // Decompõe os arquivos do evento e casa com integrações (view.baseName + suffix).
    const parsedFiles = parsed.data.Records.map((r) => parseFileName(path.basename(r.s3.object.key))).filter(
      (p) => p.valid
    )

    const integrations = await prisma.fileIntegration.findMany({
      where: { active: true },
      include: { view: true },
    })

    const integrationIds = integrations
      .filter((i) => parsedFiles.some((p) => p.baseName === i.view.baseName && p.product === i.suffix))
      .map((i) => i.id)

    if (integrationIds.length === 0) return reply.status(200).send({ message: 'No matching integrations' })

    const executionId = await runTransfer({ triggeredBy: TriggerType.S3_EVENT, integrationIds })
    return reply.status(202).send({ executionId })
  })
}
