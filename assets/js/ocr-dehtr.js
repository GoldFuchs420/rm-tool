/*
 * Deutsche Handschrifterkennung (zeilenbasiert) via naeyn/de-htr-web-v2
 * (Apache-2.0, ONNX, läuft komplett offline im Browser über
 * onnxruntime-web). Vorverarbeitung/Decoding exakt nach Modellkarte:
 * Graustufe, Höhe 64, Breite auf Vielfaches von 4 gepadded, rohe [0,1]-
 * Werte (keine externe Normalisierung), greedy CTC-Dekodierung; zu breite
 * Zeilen werden an Wortlücken in Passagen <= 1024 px geteilt.
 * Siehe docs/ocr-pipeline.md, Stufe 3.
 */
(function () {
  'use strict';
  const R = (window.RMX = window.RMX || {});

  /* fp32 statt int8: das int8-Modell nutzt ConvInteger-Knoten, die das
     WASM-EP von onnxruntime-web nicht implementiert (NOT_IMPLEMENTED bei
     der Session-Erstellung). fp32 hat identische Schnittstelle und
     praktisch identische Genauigkeit (8,0 % vs. 8,01 % CER). */
  const MODEL_URL = '/assets/models/de-htr-v2/model-fp32.onnx';
  const CONFIG_URL = '/assets/models/de-htr-v2/config.json';
  const TARGET_H = 64, MAX_W = 1024;

  let sessionPromise = null;
  let configPromise = null;

  function loadSession() {
    if (!sessionPromise) {
      sessionPromise = R.load.ort().then(function (ort) {
        return ort.InferenceSession.create(MODEL_URL);
      }).catch(function (e) { sessionPromise = null; throw e; });
    }
    return sessionPromise;
  }

  function loadConfig() {
    if (!configPromise) {
      configPromise = fetch(CONFIG_URL).then(function (res) {
        if (!res.ok) throw new Error('config.json konnte nicht geladen werden');
        return res.json();
      }).catch(function (e) { configPromise = null; throw e; });
    }
    return configPromise;
  }

  /** Skaliert ein Canvas auf Höhe 64 (Seitenverhältnis erhalten) und
      paddet die Breite rechts mit Weiß auf ein Vielfaches von 4 - exakt
      die von der Modellkarte vorgeschriebene Vorverarbeitung. */
  function prepareInput(sourceCanvas) {
    const scale = TARGET_H / sourceCanvas.height;
    const resizedW = Math.max(1, Math.round(sourceCanvas.width * scale));
    const imageW = Math.min(MAX_W, resizedW);
    const w = Math.min(MAX_W, Math.ceil(imageW / 4) * 4);
    const drawnH = resizedW > MAX_W ? Math.max(1, Math.round(TARGET_H * (MAX_W / resizedW))) : TARGET_H;
    const top = Math.floor((TARGET_H - drawnH) / 2);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = TARGET_H;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, TARGET_H);
    ctx.drawImage(sourceCanvas, 0, top, imageW, drawnH);
    // Graustufe auf [0,1] - v2 erwartet rohe Werte, keine weitere
    // Mittelwert-/Std-Normalisierung.
    return R.rmrender.grayscale(canvas);
  }

  /**
   * Erkennt den Text einer einzelnen Zeile.
   * @param {Array} lineStrokes Striche einer Zeile, z. B. R.rmsegment.lines(...)[i].strokes
   * @returns {Promise<string>}
   */
  /** Gruppiert Wortpositionen (in Ziel-Pixeln) in Passagen <= maxW. */
  function planChunks(starts, ends, maxW) {
    const groups = [];
    let first = 0;
    for (let i = 0; i < starts.length; i++) {
      if (i > first && ends[i] - starts[first] > maxW) {
        groups.push([first, i - 1]);
        first = i;
      }
    }
    groups.push([first, starts.length - 1]);
    return groups.filter(function (g) { return g[1] >= g[0]; });
  }

  async function recognizeLine(lineStrokes, preCanvas, opts) {
    const [ort, session, config] = await Promise.all([R.load.ort(), loadSession(), loadConfig()]);
    const bounds = R.rmlines.bounds(lineStrokes);
    // Achtung: R.rmlines.bounds hat keine Hoehe/Breite-Felder - Zeilenhoehe
    // muss aus maxY-minY berechnet werden!
    if (!bounds) return '';
    const lineH = Math.max(1, bounds.maxY - bounds.minY);
    const scale = TARGET_H / lineH;

    // Breite Zeilen werden an Wortlücken in Passagen <= MAX_W geteilt,
    // statt sie horizontal zu stauchen (Qualitätskiller bei vollen
    // Notizbuch-Zeilen). Einzeln zu breite Teile schrumpft prepareInput
    // proportional, wie die Referenz-App.
    let parts = [lineStrokes];
    if (bounds.width * scale > MAX_W && R.rmsegment.words) {
      const words = R.rmsegment.words(lineStrokes);
      const pad = Math.max(4, (bounds.maxY - bounds.minY) * 0.15);
      if (words.length > 1) {
        const starts = words.map(function (w) { return (w.left - pad) * scale; });
        const ends = words.map(function (w) { return (w.right + pad) * scale; });
        parts = planChunks(starts, ends, MAX_W).map(function (g) {
          return words.slice(g[0], g[1] + 1).reduce(function (acc, w) { return acc.concat(w.strokes); }, []);
        });
      }
    }

    const texts = [];
    for (let i = 0; i < parts.length; i++) {
      const b = parts.length === 1 ? bounds : R.rmlines.bounds(parts[i]);
      if (!b) continue;
      const raw = (preCanvas && parts.length === 1) ? preCanvas : R.rmrender.toCanvas(parts[i], b, { scale: 2, strokeWidth: opts && opts.strokeWidth });
      const prepped = prepareInput(raw);
      const tensor = new ort.Tensor('float32', prepped.data, [1, 1, prepped.height, prepped.width]);
      const result = await session.run({ image: tensor });
      const logits = result.logits;
      const text = R.ocrCtc.decode(logits.data, logits.dims[1], logits.dims[2], config.alphabet);
      if (text) texts.push(text);
    }
    return texts.join(' ');
  }

  R.ocrDeHtr = { recognizeLine: recognizeLine, prepareInput: prepareInput, planChunks: planChunks };
})();
