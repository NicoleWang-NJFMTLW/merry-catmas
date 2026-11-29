// 处理访问者自己的猫照片：找出猫在哪（物体识别）、抠出猫的轮廓（图像分割）
// 在后台线程里、在访问者自己的浏览器里运行，照片不会上传到任何地方
self.exports = {};
if (!self.document) self.document = {};   // MediaPipe 的抠图功能会检查网页的 document，后台线程里没有，补一个空的
importScripts('./lib/mediapipe/vision_bundle_worker.js');
const vision = self.exports;

let detector = null, segmenter = null;

async function make(Cls, fileset, opts) {
  try { return await Cls.createFromOptions(fileset, { ...opts, baseOptions: { ...opts.baseOptions, delegate: 'GPU' } }); }
  catch (e) { return await Cls.createFromOptions(fileset, { ...opts, baseOptions: { ...opts.baseOptions, delegate: 'CPU' } }); }
}

self.onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.type === 'init') {
      const base = new URL('./lib/mediapipe/', self.location).href;
      const fileset = await vision.FilesetResolver.forVisionTasks(base + 'wasm');
      detector = await make(vision.ObjectDetector, fileset, {
        baseOptions: { modelAssetPath: base + 'efficientdet_lite0.tflite' }, runningMode: 'IMAGE',
        scoreThreshold: 0.15, maxResults: 1, categoryAllowlist: ['cat'],
      });
      segmenter = await make(vision.ImageSegmenter, fileset, {
        baseOptions: { modelAssetPath: base + 'deeplab_v3.tflite' }, runningMode: 'IMAGE',
        outputCategoryMask: true, outputConfidenceMasks: false,
      });
      self.postMessage({ id: m.id, ok: true });
    } else if (m.type === 'detect') {
      // 返回猫的方框 [x, y, 宽, 高]（像素）；找不到就返回 null
      const r = detector.detect(m.bitmap);
      const d = r.detections && r.detections[0];
      const b = d && d.boundingBox;
      m.bitmap.close();
      self.postMessage({ id: m.id, box: b ? [b.originX, b.originY, b.width, b.height] : null });
    } else if (m.type === 'segment') {
      // 返回每个像素是不是猫（DeepLab 的第 8 类 = cat）
      const r = segmenter.segment(m.bitmap);
      const mk = r.categoryMask;
      const src = mk.getAsUint8Array();
      const cat = new Uint8Array(src.length);
      for (let i = 0; i < src.length; i++) cat[i] = src[i] === 8 ? 1 : 0;
      const w = mk.width, h = mk.height;
      r.close(); m.bitmap.close();
      self.postMessage({ id: m.id, mask: cat, w, h }, [cat.buffer]);
    }
  } catch (err) {
    self.postMessage({ id: m.id, error: String((err && err.message) || err) });
  }
};
