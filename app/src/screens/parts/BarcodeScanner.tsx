import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { workshopOps } from '@/data/repository'
import type { ScanMatch, ScanResolution } from '@/data/workshop-ops-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { LiveOnlyNotice, SourceNote } from '@/screens/portals/purchase/insights'
import { Code, NotRecorded, OpsPage, Pill, type Tone } from '../workshop-ops/shared'

/** Barcode Scanner (feature-map 062, BLK-013 wave 2 pack AC). Was an honest
 *  gap: no scanner, nothing to match against, nowhere to record.
 *
 *  A scanned or typed code is now resolved against what the workshop already
 *  records — a part's SKU, a vehicle's plate or VIN, a job card's code and a
 *  tool's asset tag — by `GET /scan/resolve`, which looks only where the
 *  signed-in role may already read and ignores case and spaces. The camera
 *  is the browser's own barcode reader where the browser has one
 *  (`BarcodeDetector`); a hardware scanner that types into the field, or a
 *  person typing, works everywhere. Nothing is invented: an unknown code
 *  says "no match". A scan moves no stock and is not logged — there is no
 *  scan history, and the screen says so. */

const KIND: Record<ScanMatch['kind'], { label: string; tone: Tone }> = {
  part: { label: 'Part', tone: 'blue' },
  vehicle: { label: 'Vehicle', tone: 'navy' },
  job_card: { label: 'Job Card', tone: 'orange' },
  equipment: { label: 'Tool', tone: 'bright' },
}

interface DetectorLike {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>
}
type DetectorCtor = new (options?: { formats?: string[] }) => DetectorLike

function detectorCtor(): DetectorCtor | null {
  const ctor = (globalThis as { BarcodeDetector?: DetectorCtor }).BarcodeDetector
  return typeof ctor === 'function' ? ctor : null
}

export function BarcodeScanner() {
  const { t } = usePreferences()
  const [code, setCode] = useState('')
  const [last, setLast] = useState<ScanResolution | null>(null)
  const [camera, setCamera] = useState<'off' | 'on' | 'denied'>('off')
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const canUseCamera = detectorCtor() !== null && typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)

  const resolve = useMutation({
    mutationFn: (value: string) => workshopOps!.scanResolve(value),
    onSuccess: (result) => setLast(result),
  })

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setCamera((c) => (c === 'on' ? 'off' : c))
  }

  useEffect(() => stopCamera, [])

  useEffect(() => {
    if (camera !== 'on') return
    const Ctor = detectorCtor()
    const video = videoRef.current
    if (!Ctor || !video) return
    const detector = new Ctor()
    let cancelled = false
    const tick = async () => {
      if (cancelled) return
      try {
        const [hit] = await detector.detect(video)
        if (hit?.rawValue) {
          setCode(hit.rawValue)
          resolve.mutate(hit.rawValue)
          stopCamera()
          return
        }
      } catch {
        /* A frame the detector cannot read yet; try the next one. */
      }
      window.setTimeout(() => void tick(), 400)
    }
    void tick()
    return () => {
      cancelled = true
    }
    // resolve.mutate is stable for the component's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera])

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      streamRef.current = stream
      setCamera('on')
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          void videoRef.current.play()
        }
      }, 0)
    } catch {
      setCamera('denied')
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const value = code.trim()
    if (value) resolve.mutate(value)
  }

  const columns: Column<ScanMatch>[] = [
    { header: 'Type', cell: (m) => <Pill tone={KIND[m.kind].tone}>{t(KIND[m.kind].label)}</Pill> },
    { header: 'Code', cell: (m) => m.code, code: true },
    { header: 'Name', cell: (m) => m.label },
    {
      header: 'Detail',
      cell: (m) =>
        m.kind === 'part' && m.onHand !== undefined ? (
          <span>
            {t('On hand')}: <span dir="ltr">{m.onHand}</span>
          </span>
        ) : m.detail ? (
          <Code>{m.detail}</Code>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
  ]

  if (workshopOps === null) {
    return (
      <OpsPage icon="ScanLine" title="Barcode Scanner" subtitle="Scan a code to find the part, vehicle, job or tool">
        <LiveOnlyNotice endpoint="scan/resolve" />
      </OpsPage>
    )
  }

  const searchedNames = last
    ? [
        last.searched.parts ? t('parts') : null,
        last.searched.vehicles ? t('vehicles') : null,
        last.searched.jobCards ? t('job cards') : null,
        last.searched.equipment ? t('tools') : null,
      ].filter(Boolean)
    : []

  return (
    <OpsPage icon="ScanLine" title="Barcode Scanner" subtitle="Scan a code to find the part, vehicle, job or tool">
      <Card className="flex flex-col gap-3 p-4">
        <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={t('Scan or type a SKU, plate, VIN, job card or asset tag')}
            aria-label={t('Code to look up')}
            className="min-w-[240px] flex-1"
            autoFocus
          />
          <Button type="submit" size="md" disabled={!code.trim() || resolve.isPending}>
            <Icon name="Search" size={15} />
            {resolve.isPending ? t('Looking up...') : t('Look Up')}
          </Button>
          {canUseCamera ? (
            camera === 'on' ? (
              <Button type="button" size="md" variant="subtle" onClick={stopCamera}>
                {t('Stop Camera')}
              </Button>
            ) : (
              <Button type="button" size="md" variant="subtle" onClick={() => void startCamera()}>
                <Icon name="Camera" size={15} />
                {t('Scan With Camera')}
              </Button>
            )
          ) : null}
        </form>
        {camera === 'on' ? (
          <video ref={videoRef} className="max-h-64 w-full rounded-lg bg-inset object-cover" muted playsInline aria-label={t('Camera preview')} />
        ) : null}
        {camera === 'denied' ? <NotRecorded>{t('The camera could not be opened. Type the code, or use a scanner that types into the field.')}</NotRecorded> : null}
        {!canUseCamera ? (
          <NotRecorded>{t('This browser has no built-in barcode reader, so the camera is not offered. A hardware scanner that types into the field works here.')}</NotRecorded>
        ) : null}
      </Card>

      {resolve.isError ? (
        <ErrorState description={resolve.error instanceof Error ? resolve.error.message : undefined} onRetry={() => code.trim() && resolve.mutate(code.trim())} />
      ) : null}

      {last ? (
        <>
          <SourceNote>
            {t('Looked up')} <Code>{last.code}</Code> {t('in')} {searchedNames.join(', ')}.{' '}
            {t('Only what your role may already see is searched.')}
          </SourceNote>
          <DataTable
            caption="Scan result"
            columns={columns}
            rows={last.matches}
            rowKey={(m) => `${m.kind}-${m.id}`}
            mobileCard={(m) => (
              <>
                <MobileCardHeader title={m.label} trailing={<Pill tone={KIND[m.kind].tone}>{t(KIND[m.kind].label)}</Pill>} />
                <MobileCardRow label={t('Code')}>
                  <Code>{m.code}</Code>
                </MobileCardRow>
              </>
            )}
            empty={<EmptyState icon="ScanBarcode" title={t('No match for this code')} description={t('Nothing on record carries it.')} />}
          />
        </>
      ) : null}
      <NotRecorded>{t('A scan only looks a code up: it moves no stock and is not logged, so there is no scan history.')}</NotRecorded>
    </OpsPage>
  )
}
