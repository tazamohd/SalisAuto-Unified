import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** The device half of MB3, with the plugins replaced at `lib/capture.ts`.
 *
 *  jsdom is never a native platform, so without this the only path the suite
 *  would ever exercise is the browser fallback (which `e2e/native-capture.spec.ts`
 *  covers). What matters on a device is the order of things: the app explains
 *  why it wants the camera *before* the one system prompt the OS will ever
 *  show, does not ask at all when the user says not now, and says how to turn
 *  the camera back on after a refusal instead of failing silently. */

const capture = vi.hoisted(() => ({
  native: true,
  access: 'prompt' as 'granted' | 'prompt' | 'denied',
  requested: 'granted' as 'granted' | 'prompt' | 'denied',
  requestCameraAccess: vi.fn(),
  takePhoto: vi.fn(),
  scanCode: vi.fn(),
}))

vi.mock('@/lib/capture', () => ({
  nativeCaptureAvailable: () => capture.native,
  cameraAccess: async () => capture.access,
  requestCameraAccess: capture.requestCameraAccess,
  takePhoto: capture.takePhoto,
  scanCode: capture.scanCode,
}))

const photo = new File(['jpeg'], 'photo.jpg', { type: 'image/jpeg' })

beforeEach(() => {
  capture.native = true
  capture.access = 'prompt'
  capture.requestCameraAccess.mockReset().mockImplementation(async () => capture.requested)
  capture.takePhoto.mockReset().mockResolvedValue(photo)
  capture.scanCode.mockReset().mockResolvedValue('1HGCM82633A004352')
})

async function renderPhotoButton() {
  const { PhotoCaptureButton } = await import('@/components/ui/CameraCapture')
  const onFile = vi.fn()
  renderWithProviders(<PhotoCaptureButton label="Take a photo" onFile={onFile} />)
  return onFile
}

describe('PhotoCaptureButton on a device', () => {
  it('explains, then asks, then hands over the photo', async () => {
    const onFile = await renderPhotoButton()
    await userEvent.click(screen.getByRole('button', { name: 'Take a photo' }))

    // The rationale comes first, and nothing has been asked of the OS yet.
    expect(await screen.findByText('Allow camera access')).toBeInTheDocument()
    expect(screen.getByText(/photograph the vehicle/)).toBeInTheDocument()
    expect(capture.requestCameraAccess).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await waitFor(() => expect(onFile).toHaveBeenCalledWith(photo))
    expect(capture.requestCameraAccess).toHaveBeenCalledTimes(1)
  })

  it('asks nothing of the OS when the user says not now', async () => {
    const onFile = await renderPhotoButton()
    await userEvent.click(screen.getByRole('button', { name: 'Take a photo' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Not now' }))

    await waitFor(() => expect(screen.queryByText('Allow camera access')).not.toBeInTheDocument())
    expect(capture.requestCameraAccess).not.toHaveBeenCalled()
    expect(capture.takePhoto).not.toHaveBeenCalled()
    expect(onFile).not.toHaveBeenCalled()
  })

  it('goes straight to the camera once access is granted', async () => {
    capture.access = 'granted'
    const onFile = await renderPhotoButton()
    await userEvent.click(screen.getByRole('button', { name: 'Take a photo' }))

    await waitFor(() => expect(onFile).toHaveBeenCalledWith(photo))
    expect(screen.queryByText('Allow camera access')).not.toBeInTheDocument()
  })

  it('says how to turn the camera back on after a refusal', async () => {
    capture.access = 'denied'
    const onFile = await renderPhotoButton()
    await userEvent.click(screen.getByRole('button', { name: 'Take a photo' }))

    expect(await screen.findByText('Camera access is off')).toBeInTheDocument()
    expect(capture.takePhoto).not.toHaveBeenCalled()
    expect(onFile).not.toHaveBeenCalled()
  })

  it('does nothing when the user cancels the camera', async () => {
    capture.access = 'granted'
    capture.takePhoto.mockResolvedValue(null)
    const onFile = await renderPhotoButton()
    await userEvent.click(screen.getByRole('button', { name: 'Take a photo' }))

    await waitFor(() => expect(capture.takePhoto).toHaveBeenCalled())
    expect(onFile).not.toHaveBeenCalled()
    expect(screen.queryByText('Could not take the photo')).not.toBeInTheDocument()
  })

  it('renders no file input on a device', async () => {
    await renderPhotoButton()
    expect(document.querySelector('input[type="file"]')).toBeNull()
  })
})

describe('PhotoCaptureButton in a browser', () => {
  it('is a file input that asks for the rear camera', async () => {
    capture.native = false
    const onFile = await renderPhotoButton()
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!
    expect(input.getAttribute('capture')).toBe('environment')

    await userEvent.upload(input, photo)
    expect(onFile).toHaveBeenCalledWith(photo)
    expect(capture.takePhoto).not.toHaveBeenCalled()
  })
})

describe('VIN field', () => {
  async function renderVinField() {
    const { z } = await import('zod')
    const { Field, Form, useZodForm } = await import('@/components/ui/Form')
    function Harness() {
      const form = useZodForm({
        schema: z.object({ vin: z.string() }),
        initial: { vin: '' },
        onSubmit: async () => {},
      })
      return (
        <Form form={form}>
          <Field name="vin" label="VIN" kind="vin" />
        </Form>
      )
    }
    renderWithProviders(<Harness />)
  }

  it('fills a scanned VIN, normalised, and checks its digit', async () => {
    capture.access = 'granted'
    capture.scanCode.mockResolvedValue('I1HGCM82633A004352') // Code 39 import marker
    await renderVinField()

    await userEvent.click(screen.getByRole('button', { name: 'Scan VIN barcode' }))
    await waitFor(() => expect(screen.getByLabelText('VIN')).toHaveValue('1HGCM82633A004352'))
    expect(screen.getByText('Check digit verified')).toBeInTheDocument()
  })

  it('shows a misread VIN as one, rather than accepting it', async () => {
    capture.access = 'granted'
    capture.scanCode.mockResolvedValue('1HGCM82633A004353')
    await renderVinField()

    await userEvent.click(screen.getByRole('button', { name: 'Scan VIN barcode' }))
    expect(await screen.findByText(/check digit does not match/)).toBeInTheDocument()
  })
})
