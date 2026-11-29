// 手势识别 + 识别猫：放在后台线程里运行，不占用动画的主线程（避免卡顿）
// 摄像头画面只在本机浏览器里处理，不会上传
self.exports = {};
importScripts('./lib/mediapipe/vision_bundle_worker.js');
const vision = self.exports;

let recognizer = null, detector = null;

async function make(Cls, fileset, opts) {
  try { return await Cls.createFromOptions(fileset, { ...opts, baseOptions: { ...opts.baseOptions, delegate: 'GPU' } }); }
  catch (e) { return await Cls.createFromOptions(fileset, { ...opts, baseOptions: { ...opts.baseOptions, delegate: 'CPU' } }); }
}

self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === 'init') {
    try {
      const base = new URL('./lib/mediapipe/', self.location).href;
      const fileset = await vision.FilesetResolver.forVisionTasks(base + 'wasm');
      recognizer = await make(vision.GestureRecognizer, fileset, {
        baseOptions: { modelAssetPath: base + 'gesture_recognizer.task' }, runningMode: 'VIDEO', numHands: 1,
      });
      detector = await make(vision.ObjectDetector, fileset, {
        baseOptions: { modelAssetPath: base + 'efficientdet_lite0.tflite' }, runningMode: 'VIDEO',
        scoreThreshold: 0.4, maxResults: 1, categoryAllowlist: ['cat'],
      });
      self.postMessage({ type: 'ready' });
    } catch (err) {
      self.postMessage({ type: 'error', message: String((err && err.message) || err) });
    }
    return;
  }
  if (m.type === 'frame') {
    const out = { type: 'result' };
    try {
      const r = recognizer.recognizeForVideo(m.bitmap, m.ts);
      const lm = r.landmarks && r.landmarks[0];
      if (lm) {
        // 只传回用得到的 5 个关键点：手腕、拇指尖、食指中关节、食指尖、中指根
        out.hand = [0, 4, 6, 8, 9].map((i) => [lm[i].x, lm[i].y]);
        out.name = (r.gestures[0] && r.gestures[0][0] && r.gestures[0][0].categoryName) || 'None';
      }
      if (m.cat) {
        const d = detector.detectForVideo(m.bitmap, m.ts + 1);
        out.cat = !!(d.detections && d.detections.length);
      }
    } catch (err) {
      out.err = String((err && err.message) || err);
    }
    m.bitmap.close();
    self.postMessage(out);
  }
};
