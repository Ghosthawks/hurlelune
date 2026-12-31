// Lire un QR code depuis l'appli : sur iPhone, l'appareil photo ouvre toujours le navigateur, jamais l'appli installée.
export const PEUT_SCANNER = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
// Renvoie de quoi arrêter. trouve(texte) dit vrai quand c'est le bon code.
export async function scanner(video, trouve) {
  const flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false }); let fini = false;
  const arreter = () => { fini = true; flux.getTracks().forEach(t => t.stop()); video.srcObject = null; };
  try {
    video.srcObject = flux; video.muted = true; video.setAttribute('playsinline', ''); await video.play();
    let natif = null; try { if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('qr_code')) natif = new BarcodeDetector({ formats: ['qr_code'] }); } catch { /* absent */ }
    const jsQR = natif ? null : (await import('./jsqr.js')).default, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    (async () => {
      while (!fini) {
        await new Promise(r => setTimeout(r, 160)); if (fini || !video.videoWidth) continue; let t = null;
        try {
          if (natif) { const l = await natif.detect(video); t = l.length ? l[0].rawValue : null; }
          else { const k = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight)); c.width = Math.round(video.videoWidth * k); c.height = Math.round(video.videoHeight * k); x.drawImage(video, 0, 0, c.width, c.height); const r = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'dontInvert' }); t = r && r.data; }
        } catch { /* image pas prête */ }
        if (t && !fini && trouve(t)) arreter();
      }
    })();
  } catch (e) { arreter(); throw e; }
  return arreter;
}
