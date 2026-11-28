const MAX_TARGET_BYTES = 360 * 1024

function decodeDataUrlSize(dataUrl) {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
  return Math.round((base64.length * 3) / 4)
}

function loadBitmap(file) {
  if (typeof createImageBitmap === 'function') {
    return createImageBitmap(file, { imageOrientation: 'from-image' })
      .then((bitmap) => ({
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => bitmap.close && bitmap.close()
      }))
      .catch(() => loadElement(file))
  }
  return loadElement(file)
}

function loadElement(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        resolve({
          source: img,
          width: img.naturalWidth || img.width,
          height: img.naturalHeight || img.height,
          release: () => {}
        })
      }
      img.onerror = () => reject(new Error('图片读取失败，请换一张 JPG/PNG 图片'))
      img.src = reader.result
    }
    reader.onerror = () => reject(new Error('图片读取失败，请换一张 JPG/PNG 图片'))
    reader.readAsDataURL(file)
  })
}

function draw(source, width, height, quality) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('当前浏览器不支持图片处理')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, width, height)
  return canvas.toDataURL('image/jpeg', quality)
}

export async function compressImage(file, { maxSize = 1280, quality = 0.8, targetBytes = MAX_TARGET_BYTES } = {}) {
  if (!file || !file.size) throw new Error('请选择图片文件')
  if (file.type && !/^image\//.test(file.type)) throw new Error('请选择 JPG/PNG 图片')
  const image = await loadBitmap(file)
  try {
    let width = image.width
    let height = image.height
    if (width > maxSize || height > maxSize) {
      const ratio = Math.min(maxSize / width, maxSize / height)
      width = Math.max(1, Math.round(width * ratio))
      height = Math.max(1, Math.round(height * ratio))
    }
    let q = Math.min(0.85, quality)
    let dataUrl = draw(image.source, width, height, q)
    let bytes = decodeDataUrlSize(dataUrl)
    let guard = 0
    while (bytes > targetBytes && q > 0.52 && guard < 4) {
      q = Math.max(0.52, q - 0.09)
      dataUrl = draw(image.source, width, height, q)
      bytes = decodeDataUrlSize(dataUrl)
      guard += 1
    }
    while (bytes > targetBytes && (width > 720 || height > 720) && guard < 7) {
      width = Math.max(1, Math.round(width * 0.82))
      height = Math.max(1, Math.round(height * 0.82))
      dataUrl = draw(image.source, width, height, q)
      bytes = decodeDataUrlSize(dataUrl)
      guard += 1
    }
    return dataUrl
  } finally {
    image.release()
  }
}