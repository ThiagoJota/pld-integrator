import SftpClient from 'ssh2-sftp-client'
import { Readable } from 'stream'
import { getSftpSecret } from './secrets'
import type { Tenant } from '@prisma/client'

export async function transferFileToTenant(
  tenant: Tenant,
  stream: Readable,
  remoteFileName: string
): Promise<void> {
  const sftp = new SftpClient()
  const secret = await getSftpSecret(tenant.sftpSecretArn)

  try {
    await sftp.connect({
      host: tenant.sftpHost,
      port: tenant.sftpPort,
      username: tenant.sftpUser,
      ...(secret.privateKey
        ? { privateKey: secret.privateKey, passphrase: secret.passphrase }
        : { password: secret.password }),
      readyTimeout: 30000,
    })

    const remotePath = `${tenant.sftpRemotePath}/${remoteFileName}`
    await sftp.put(stream, remotePath)
  } finally {
    await sftp.end()
  }
}

export interface SftpTestParams {
  sftpHost: string
  sftpPort: number
  sftpUser: string
  sftpSecretArn: string
  sftpRemotePath: string
}

export interface SftpTestResult {
  ok: boolean
  message: string
  durationMs: number
  pathAccessible?: boolean
}

/**
 * Testa a conexão SFTP com as credenciais do Secrets Manager (pelo ARN informado)
 * e verifica se o diretório remoto é acessível. Não escreve nada no servidor.
 */
export async function testSftpConnection(p: SftpTestParams): Promise<SftpTestResult> {
  const startedAt = Date.now()
  const elapsed = () => Date.now() - startedAt

  let secret
  try {
    secret = await getSftpSecret(p.sftpSecretArn)
  } catch (err) {
    return {
      ok: false,
      durationMs: elapsed(),
      message: `Falha ao obter a credencial no Secrets Manager: ${describeError(err)}`,
    }
  }

  if (!secret.password && !secret.privateKey) {
    return {
      ok: false,
      durationMs: elapsed(),
      message: 'A secret não contém "password" nem "privateKey".',
    }
  }

  const sftp = new SftpClient()
  try {
    await sftp.connect({
      host: p.sftpHost,
      port: p.sftpPort,
      username: p.sftpUser,
      ...(secret.privateKey
        ? { privateKey: secret.privateKey, passphrase: secret.passphrase }
        : { password: secret.password }),
      readyTimeout: 15000,
    })

    let pathAccessible = false
    try {
      await sftp.stat(p.sftpRemotePath)
      pathAccessible = true
    } catch {
      pathAccessible = false
    }

    return {
      ok: true,
      durationMs: elapsed(),
      pathAccessible,
      message: pathAccessible
        ? `Conexão bem-sucedida e diretório "${p.sftpRemotePath}" acessível.`
        : `Conexão bem-sucedida, mas o diretório "${p.sftpRemotePath}" não foi encontrado/acessível.`,
    }
  } catch (err) {
    return { ok: false, durationMs: elapsed(), message: describeError(err) }
  } finally {
    try {
      await sftp.end()
    } catch {
      /* ignore */
    }
  }
}

function describeError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err)
  if (/ENOTFOUND|getaddrinfo/i.test(msg)) return 'Host não encontrado (DNS).'
  if (/ECONNREFUSED/i.test(msg)) return 'Conexão recusada pelo servidor (porta/firewall).'
  if (/ETIMEDOUT|Timed out|readyTimeout/i.test(msg)) return 'Tempo de conexão esgotado.'
  if (/All configured authentication methods failed|authentication/i.test(msg)) return 'Falha de autenticação (usuário/senha/chave).'
  return msg
}
