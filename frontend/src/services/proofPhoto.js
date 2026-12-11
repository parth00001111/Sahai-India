const maxBytes = 10 * 1024 * 1024

export async function readPhotoLocation(file) {
  if (file.size > maxBytes) throw new Error('This photo is larger than 10 MB. Choose a smaller original.')
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer())
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  const png = [137, 80, 78, 71, 13, 10, 26, 10].every((byte, i) => bytes[i] === byte)
  if (!jpeg && !png) throw new Error('Choose a JPEG or PNG photo.')

  const { default: exifr } = await import('exifr')
  const gps = await exifr.parse(await file.arrayBuffer(), { xmp: false, tiff: false, exif: false, gps: true, translateValues: false }).catch(() => null)
  if (!gps || !['N', 'S'].includes(gps.GPSLatitudeRef) || !['E', 'W'].includes(gps.GPSLongitudeRef) ||
      !Number.isFinite(gps.latitude) || Math.abs(gps.latitude) > 90 ||
      !Number.isFinite(gps.longitude) || Math.abs(gps.longitude) > 180) {
    throw new Error('No readable GPS tag. Choose the original from your camera roll, or take a new photo with camera location enabled.')
  }
  return { lat: gps.latitude, lng: gps.longitude }
}

export function proofPinDistance(location, lat, lng) {
  if (!location || lat == null || lng == null || lat === '' || lng === '') return null
  const rad = Math.PI / 180
  const h = Math.sin((lat - location.lat) * rad / 2) ** 2 +
    Math.cos(location.lat * rad) * Math.cos(lat * rad) * Math.sin((lng - location.lng) * rad / 2) ** 2
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)))
}
