// The product «Фото» array's description: the photos as tiles (./GalleryTiles) and «Завантажити кілька»: drop (or pick) many photos and videos at once —
// each is uploaded to Media one by one (in the chosen order, a progress bar per file) and appended as a gallery row.
// A video gets its cover made in the browser (the first frame → JPEG) and becomes a row { image: cover, video }.
// Alt texts are «<назва товару> — фото N». Videos over 50 MB are refused before uploading. Client component:
// Read-only staff (a manager) see the tiles only, no upload. Client component:
// @payloadcms/ui useForm (addFieldRow), useFormFields, useDocumentInfo; REST POST /api/media with the admin session (XHR for progress).
'use client'

import { useDocumentInfo, useForm, useFormFields, useFormModified } from '@payloadcms/ui'
import React, { useRef, useState } from 'react'

import { GalleryTiles } from './GalleryTiles'
import './index.scss'

type Job = {
  key: string
  name: string
  kind: 'photo' | 'video'
  progress: number
  state: 'wait' | 'up' | 'done' | 'error'
  error?: string
}

const VIDEO_MAX = 50 * 1024 * 1024

/** POST a file to Media; resolves with the new doc's id. */
function upload(
  file: Blob,
  name: string,
  alt: string,
  onProgress: (p: number) => void,
): Promise<number> {
  return new Promise((resolve, reject) => {
    const body = new FormData()
    body.append('file', file, name)
    body.append('_payload', JSON.stringify({ alt }))
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/media')
    xhr.withCredentials = true
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total)
    xhr.onload = () => {
      try {
        const res = JSON.parse(xhr.responseText)
        if (xhr.status < 300 && res?.doc?.id != null) resolve(res.doc.id)
        else reject(new Error(res?.errors?.[0]?.message || `Помилка ${xhr.status}`))
      } catch {
        reject(new Error(`Помилка ${xhr.status}`))
      }
    }
    xhr.onerror = () => reject(new Error('Немає з’єднання'))
    xhr.send(body)
  })
}

/** The video's first frame as a JPEG (its cover in cards, the cart and social previews). */
async function coverOf(file: File): Promise<Blob | null> {
  const url = URL.createObjectURL(file)
  try {
    const v = document.createElement('video')
    v.muted = true
    v.playsInline = true
    v.preload = 'auto'
    v.src = url
    await new Promise<void>((res, rej) => {
      v.onloadeddata = () => res()
      v.onerror = () => rej(new Error('video'))
    })
    await new Promise<void>((res) => {
      v.onseeked = () => res()
      v.currentTime = 0.1
      setTimeout(res, 1500)
    })
    const c = document.createElement('canvas')
    c.width = v.videoWidth
    c.height = v.videoHeight
    c.getContext('2d')?.drawImage(v, 0, 0)
    return await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.88))
  } catch {
    return null
  } finally {
    URL.revokeObjectURL(url)
  }
}

export const GalleryBulkUpload: React.FC<{ path?: string }> = ({ path = 'gallery' }) => {
  const { addFieldRow, getDataByPath } = useForm()
  const title = useFormFields(([fields]) => fields.title?.value as string | undefined)
  const [jobs, setJobs] = useState<Job[]>([])
  const [over, setOver] = useState(false)
  const busy = jobs.some((j) => j.state === 'wait' || j.state === 'up')
  const input = useRef<HTMLInputElement>(null)
  const { docPermissions, hasPublishedDoc, unpublishedVersionCount } = useDocumentInfo()
  const canEdit = !!docPermissions?.update
  // Everything is on the site (published, nothing new): the finished uploads and «…після «Опублікувати»» go away
  const modified = useFormModified()
  const allLive = !!hasPublishedDoc && !unpublishedVersionCount && !modified
  const shown = allLive ? jobs.filter((j) => j.state !== 'done') : jobs

  const patch = (key: string, p: Partial<Job>) =>
    setJobs((all) => all.map((j) => (j.key === key ? { ...j, ...p } : j)))

  const run = async (files: File[]) => {
    const list = files.filter(
      (f) => f.type.startsWith('image/') || f.type === 'video/mp4' || f.type === 'video/webm',
    )
    if (!list.length) return
    const batch: Job[] = list.map((f, i) => ({
      key: `${Date.now()}-${i}`,
      name: f.name,
      kind: f.type.startsWith('video/') ? 'video' : 'photo',
      progress: 0,
      state: f.type.startsWith('video/') && f.size > VIDEO_MAX ? 'error' : 'wait',
      error: f.type.startsWith('video/') && f.size > VIDEO_MAX ? 'більше 50 МБ' : undefined,
    }))
    setJobs((all) => [...all.filter((j) => j.state !== 'done'), ...batch])
    // Numbered from the rows there now (the form's own count isn't updated until the loop is over)
    let n = (getDataByPath(path) as unknown[] | undefined)?.length ?? 0
    for (const [i, file] of list.entries()) {
      const job = batch[i]
      if (job.state === 'error') continue
      patch(job.key, { state: 'up' })
      try {
        n += 1
        const alt = `${title || 'Товар'} — ${job.kind === 'video' ? 'відео' : 'фото'} ${n}`
        let image: number
        let video: number | null = null
        if (job.kind === 'video') {
          const cover = await coverOf(file)
          if (!cover) throw new Error('не вдалося прочитати відео')
          image = await upload(cover, file.name.replace(/\.[^.]+$/, '') + '-cover.jpg', alt, (p) =>
            patch(job.key, { progress: p * 0.1 }),
          )
          video = await upload(file, file.name, alt, (p) =>
            patch(job.key, { progress: 0.1 + p * 0.9 }),
          )
        } else {
          image = await upload(file, file.name, alt, (p) => patch(job.key, { progress: p }))
        }
        const value = (v: number | null) => ({ initialValue: v, valid: true, value: v })
        addFieldRow({
          path,
          schemaPath: path,
          subFieldState: { image: value(image), video: value(video) },
        })
        patch(job.key, { state: 'done', progress: 1 })
      } catch (e) {
        patch(job.key, { state: 'error', error: e instanceof Error ? e.message : 'помилка' })
      }
    }
  }

  const pick = () => input.current?.click()
  if (!canEdit)
    return (
      <div className="gallery-bulk">
        <GalleryTiles busy={false} canEdit={false} onPick={pick} path={path} />
      </div>
    )
  // Files dropped anywhere on the tiles are uploaded (a tile dragged inside the grid only moves)
  const withFiles = (e: React.DragEvent) => e.dataTransfer.types.includes('Files')
  return (
    <div className="gallery-bulk">
      <div
        className={`gallery-bulk__drop${over ? ' is-over' : ''}`}
        onDragLeave={() => setOver(false)}
        onDragOver={(e) => {
          if (!withFiles(e)) return
          e.preventDefault()
          setOver(true)
        }}
        onDrop={(e) => {
          if (!withFiles(e)) return
          e.preventDefault()
          setOver(false)
          void run(Array.from(e.dataTransfer.files))
        }}
      >
        <GalleryTiles busy={busy} canEdit onPick={pick} path={path} />
        <small>
          Перше фото — головне.{' '}
          <span className="gallery-bulk__mouse">
            Перетягуйте плитки (або ← →), щоб змінити порядок; клік — відео чи варіант для фото.
            Файли можна кинути прямо сюди.
          </span>
          <span className="gallery-bulk__touch">
            Торкніться фото — під плитками «Раніше / Пізніше / Прибрати», нижче відео й варіант для
            фото.
          </span>{' '}
          Відео: MP4 або WebM до 50{'\u00a0'}МБ, вертикальне або квадратне, до{'\u00a0'}30{'\u00a0'}
          с — обкладинку зробимо з першого кадру.
        </small>
        <input
          accept="image/*,video/mp4,video/webm"
          hidden
          multiple
          onChange={(e) => {
            void run(Array.from(e.target.files ?? []))
            e.target.value = ''
          }}
          ref={input}
          type="file"
        />
      </div>
      {shown.length > 0 && (
        <ul className="gallery-bulk__jobs">
          {shown.map((j) => (
            <li className={`is-${j.state}`} key={j.key}>
              <span className="gallery-bulk__name">
                {j.kind === 'video' ? '▶ ' : ''}
                {j.name}
              </span>
              <span className="gallery-bulk__bar">
                <span style={{ transform: `scaleX(${j.progress})` }} />
              </span>
              <span className="gallery-bulk__state">
                {j.state === 'done'
                  ? 'додано ✓'
                  : j.state === 'error'
                    ? j.error
                    : j.state === 'up'
                      ? `${Math.round(j.progress * 100)}%`
                      : 'у черзі'}
              </span>
            </li>
          ))}
          {!busy && shown.some((j) => j.state === 'done') && (
            <li className="gallery-bulk__save">
              Фото збережено в чернетці. На сайті вони зʼявляться після «Опублікувати».
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
