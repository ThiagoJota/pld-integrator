import { S3Client, GetObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3'
import { env } from '../config/env'
import { Readable } from 'stream'

const s3 = new S3Client({ region: env.AWS_REGION })

/** Lista todas as keys sob um prefixo (paginando). */
export async function listKeysUnderPrefix(prefix: string): Promise<string[]> {
  const keys: string[] = []
  let continuationToken: string | undefined

  do {
    const response = await s3.send(
      new ListObjectsV2Command({
        Bucket: env.S3_BUCKET_NAME,
        Prefix: prefix,
        ContinuationToken: continuationToken,
      })
    )
    for (const obj of response.Contents ?? []) {
      if (obj.Key && !obj.Key.endsWith('/')) keys.push(obj.Key)
    }
    continuationToken = response.IsTruncated ? response.NextContinuationToken : undefined
  } while (continuationToken)

  return keys
}

export async function listMatchingS3Keys(pattern: string): Promise<string[]> {
  const [prefix] = pattern.split('*')
  const command = new ListObjectsV2Command({
    Bucket: env.S3_BUCKET_NAME,
    Prefix: prefix,
  })

  const response = await s3.send(command)
  const keys = (response.Contents ?? [])
    .map((obj) => obj.Key!)
    .filter((key) => matchGlob(pattern, key))

  return keys
}

export async function getS3ObjectStream(key: string): Promise<{ stream: Readable; size: number }> {
  const command = new GetObjectCommand({ Bucket: env.S3_BUCKET_NAME, Key: key })
  const response = await s3.send(command)

  if (!response.Body) throw new Error(`S3 object not found: ${key}`)

  return {
    stream: response.Body as Readable,
    size: response.ContentLength ?? 0,
  }
}

function matchGlob(pattern: string, str: string): boolean {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')
  return new RegExp(`^${escaped}$`).test(str)
}
