'use client'

import { useEffect, useRef, useState } from 'react'
import { ExternalLink, ImagePlus, Loader2, RefreshCw, Trash2, UploadCloud } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10 MB

export interface ImageUploaderProps {
  value: string
  onChange: (url: string) => void
  onUploadingChange?: (uploading: boolean) => void
  folder?: string
  cosEnabled?: boolean
  disabled?: boolean
  enablePaste?: boolean
  className?: string
}

function extractImageFromClipboard(clipboardData: DataTransfer | null): File | null {
  if (!clipboardData) return null

  if (clipboardData.items) {
    for (const item of Array.from(clipboardData.items)) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile()
        if (file) return file
      }
    }
  }

  if (clipboardData.files) {
    for (const file of Array.from(clipboardData.files)) {
      if (file.type.startsWith('image/')) {
        return file
      }
    }
  }

  return null
}

export function ImageUploader({
  value,
  onChange,
  onUploadingChange,
  folder = 'kr',
  cosEnabled = true,
  disabled = false,
  enablePaste = true,
  className,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [localPreview, setLocalPreview] = useState<string | null>(null)

  const uploadFileRef = useRef<(file: File) => Promise<void>>(async () => {})

  useEffect(() => {
    return () => {
      if (localPreview) {
        URL.revokeObjectURL(localPreview)
      }
    }
  }, [localPreview])

  useEffect(() => {
    if (!enablePaste || disabled) return

    const handlePaste = (event: ClipboardEvent) => {
      if (uploading) return
      const imageFile = extractImageFromClipboard(event.clipboardData)
      if (!imageFile) return

      event.preventDefault()
      void uploadFileRef.current(imageFile)
    }

    window.addEventListener('paste', handlePaste)
    return () => {
      window.removeEventListener('paste', handlePaste)
    }
  }, [enablePaste, disabled, uploading])

  const setUploadingState = (next: boolean) => {
    setUploading(next)
    onUploadingChange?.(next)
  }

  const uploadFile = async (file: File) => {
    setError(null)

    if (!cosEnabled) {
      setError('未配置腾讯云 COS（COS_SECRET_ID / COS_SECRET_KEY），暂无法上传图片')
      return
    }
    if (!file.type.startsWith('image/')) {
      setError('仅支持上传图片格式文件（JPG / PNG / WebP / GIF）')
      return
    }
    if (file.size > MAX_FILE_SIZE) {
      setError('图片大小不能超过 10MB')
      return
    }

    const previewUrl = URL.createObjectURL(file)
    setLocalPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return previewUrl
    })
    setUploadingState(true)

    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('folder', folder)

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      })
      const json = (await res.json()) as {
        status?: boolean
        url?: string
        message?: string
      }

      if (!res.ok || !json.status || !json.url) {
        setError(json.message ?? '图片上传失败，请重试')
        setLocalPreview((prev) => {
          if (prev) URL.revokeObjectURL(prev)
          return null
        })
        return
      }

      onChange(json.url)
      setLocalPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return null
      })
    } catch {
      setError('网络异常，图片上传失败')
      setLocalPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return null
      })
    } finally {
      setUploadingState(false)
    }
  }

  uploadFileRef.current = uploadFile

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) {
      void uploadFile(file)
    }
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    if (disabled || uploading) return
    const file = e.dataTransfer.files?.[0]
    if (file) {
      void uploadFile(file)
    }
  }

  const handleClear = () => {
    setError(null)
    if (localPreview) {
      URL.revokeObjectURL(localPreview)
      setLocalPreview(null)
    }
    onChange('')
  }

  const previewSrc = localPreview || value

  return (
    <div className={cn('space-y-2', className)}>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        disabled={disabled || uploading}
        onChange={handleFileChange}
      />

      {previewSrc ? (
        <div
          onDragOver={(e) => {
            e.preventDefault()
            if (!disabled && !uploading) setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={cn(
            'relative overflow-hidden rounded-lg border bg-muted/30 transition-colors',
            dragging && 'border-primary ring-2 ring-primary/20'
          )}
        >
          <div className="relative aspect-[16/9] max-h-56 w-full bg-stone-100 flex items-center justify-center overflow-hidden">
            <img
              src={previewSrc}
              alt="排期配图预览"
              className="h-full w-full object-cover"
            />

            {uploading ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/55 text-white text-xs backdrop-blur-[1px]">
                <Loader2 className="size-5 animate-spin" />
                <span>正在上传至腾讯云 COS...</span>
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-card px-3 py-2">
            <p className="text-xs text-muted-foreground truncate max-w-[260px]" title={value}>
              {uploading ? '上传中...' : value}
            </p>
            <div className="flex items-center gap-1.5">
              {value && !uploading ? (
                <Button type="button" variant="ghost" size="sm" asChild className="h-7 px-2 text-xs">
                  <a href={value} target="_blank" rel="noreferrer">
                    <ExternalLink className="size-3.5" />
                    原图
                  </a>
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2.5 text-xs"
                disabled={disabled || uploading || !cosEnabled}
                onClick={() => inputRef.current?.click()}
              >
                <RefreshCw className="size-3.5" />
                更换
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                disabled={disabled || uploading}
                onClick={handleClear}
              >
                <Trash2 className="size-3.5" />
                移除
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={disabled || uploading || !cosEnabled ? -1 : 0}
          onClick={() => {
            if (!disabled && !uploading && cosEnabled) {
              inputRef.current?.click()
            }
          }}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !disabled && !uploading && cosEnabled) {
              e.preventDefault()
              inputRef.current?.click()
            }
          }}
          onDragOver={(e) => {
            e.preventDefault()
            if (!disabled && !uploading && cosEnabled) setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={cn(
            'flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-7 text-center transition-colors',
            cosEnabled && !disabled && !uploading
              ? 'cursor-pointer hover:border-primary/50 hover:bg-muted/40'
              : 'cursor-not-allowed opacity-60 bg-muted/20',
            dragging && 'border-primary bg-primary/5'
          )}
        >
          <div className="flex size-10 items-center justify-center rounded-full bg-secondary text-muted-foreground">
            {dragging ? <UploadCloud className="size-5 text-primary" /> : <ImagePlus className="size-5" />}
          </div>
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-foreground">
              {cosEnabled ? '点击选择、拖拽或粘贴（⌘V / Ctrl+V）图片上传' : '尚未配置腾讯云 COS 凭证'}
            </p>
            <p className="text-xs text-muted-foreground">
              {cosEnabled
                ? '支持 JPG、PNG、WebP、GIF，单张不超过 10MB，自动上传至 COS'
                : '请在根目录 .env.local 配置 COS_SECRET_ID 与 COS_SECRET_KEY'}
            </p>
          </div>
        </div>
      )}

      {error ? <Alert variant="destructive">{error}</Alert> : null}
    </div>
  )
}
