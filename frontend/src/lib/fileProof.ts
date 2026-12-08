export function isImageProof(val?: string | null): boolean {
  if (!val) return false
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(val)) return true
  if (/^https?:\/\//i.test(val) && !/\.pdf(\?.*)?$/i.test(val)) return true
  return false
}

export function isPdfProof(val?: string | null): boolean {
  if (!val) return false
  if (/^data:application\/pdf;base64,/i.test(val)) return true
  if (/^https?:\/\/.*\.pdf(\?.*)?$/i.test(val)) return true
  return false
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('Gagal membaca file'))
    }
    reader.onerror = () => reject(new Error('Gagal membaca file'))
    reader.readAsDataURL(file)
  })
}

/**
 * Mengonversi file gambar/PDF ke Data URL. Gambar dikompresi/diperkecil agar
 * ukuran payload tetap ringan untuk disimpan dan ditampilkan kembali.
 */
export async function fileToProofDataUrl(file: File): Promise<string> {
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    return readAsDataUrl(file)
  }
  if (!file.type.startsWith('image/')) {
    return readAsDataUrl(file)
  }

  const objUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Gagal memuat pratinjau gambar'))
      el.src = objUrl
    })

    const maxDim = 1280
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1))
    const w = Math.max(1, Math.round(img.width * scale))
    const h = Math.max(1, Math.round(img.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return readAsDataUrl(file)

    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)
    return canvas.toDataURL('image/jpeg', 0.82)
  } finally {
    URL.revokeObjectURL(objUrl)
  }
}
