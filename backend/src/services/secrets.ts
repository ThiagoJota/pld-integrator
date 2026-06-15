import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager'
import { env } from '../config/env'

const client = new SecretsManagerClient({ region: env.AWS_REGION })

interface SftpSecret {
  password?: string
  privateKey?: string
  passphrase?: string
}

const cache = new Map<string, { value: SftpSecret; expiresAt: number }>()
const CACHE_TTL_MS = 5 * 60 * 1000

export async function getSftpSecret(secretArn: string): Promise<SftpSecret> {
  const cached = cache.get(secretArn)
  if (cached && cached.expiresAt > Date.now()) return cached.value

  const command = new GetSecretValueCommand({ SecretId: secretArn })
  const response = await client.send(command)

  const value: SftpSecret = JSON.parse(response.SecretString ?? '{}')
  cache.set(secretArn, { value, expiresAt: Date.now() + CACHE_TTL_MS })

  return value
}
