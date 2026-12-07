import COS from 'cos-nodejs-sdk-v5'
import { config } from '../config'

let client: COS | null = null

function getClient(): COS {
  if (!config.cos.enabled) {
    throw new Error('COS is not configured (COS_SECRET_ID / COS_SECRET_KEY)')
  }
  if (!client) {
    client = new COS({
      SecretId: config.cos.secretId,
      SecretKey: config.cos.secretKey,
    })
  }
  return client
}

export interface CosUploadResult {
  statusCode: number
  Location: string
}

/** Upload a file to Tencent COS (credentials come from env, unlike the original). */
export async function upload(
  name: string,
  filepath: string,
  bucket: string = config.cos.bucket
): Promise<CosUploadResult> {
  const cos = getClient()

  return new Promise<CosUploadResult>((resolve, reject) => {
    cos.sliceUploadFile(
      {
        Bucket: bucket,
        Region: config.cos.region,
        Key: name,
        FilePath: filepath,
      },
      (error, data) => {
        if (error) {
          console.error('[cos] upload failed:', error)
          reject(error)
        } else {
          resolve({
            statusCode: data.statusCode ?? 200,
            Location: data.Location,
          })
        }
      }
    )
  })
}

const api = { upload }

export default api
