import { seedDatabase } from '../src/setup/devSeed'
import { prisma } from '../src/services/prisma'

seedDatabase()
  .then((c) => {
    console.log(
      `Seed concluído: ${c.tenants} tenants + ${c.views} views + ${c.integrations} integrações + ${c.schedules} agendamentos + ${c.executions} execuções.`
    )
  })
  .catch(console.error)
  .finally(() => prisma.$disconnect())
