// Vigil of Ash — Client-Side ONNX Runtime Web Gesture Recognition

(() => {
    const FALLBACK_CLASSES = ["fist", "none", "palm", "peace", "thumbs_up"];
    const MEAN = [0.485, 0.456, 0.406];
    const STD = [0.229, 0.224, 0.225];
    const INPUT_SIZE = 224;
    const CONF_THRESHOLD = 0.60;
    const SMOOTH_FRAMES = 2;
    const INFER_INTERVAL_MS = 100;

    const wsStatus = document.getElementById("wsStatus");
    const webcamWrap = document.getElementById("webcamWrap");
    const previewVideo = document.getElementById("webcamPreview");
    const webcamLabel = document.getElementById("webcamLabel");

    const offscreen = document.createElement("canvas");
    offscreen.width = INPUT_SIZE;
    offscreen.height = INPUT_SIZE;
    const offCtx = offscreen.getContext("2d", { willReadFrequently: true });
    const tensorBuffer = new Float32Array(3 * INPUT_SIZE * INPUT_SIZE);

    let session = null;
    let inputName = null;
    let outputName = null;
    let classes = FALLBACK_CLASSES;
    let stream = null;
    let running = false;
    let starting = false;
    let inferTimer = null;
    let history = [];

    function setStatus(text, isOnline = false) {
        wsStatus.textContent = text;
        wsStatus.className = isOnline ? "pill online" : "pill offline";
    }

    function configureOrt() {
        if (typeof ort === "undefined") {
            throw new Error("ONNX Runtime Web script not loaded");
        }
        ort.env.wasm.numThreads = 1;
        ort.env.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/";
    }

    function parseClasses(parsed) {
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        if (parsed && typeof parsed === "object") {
            const entries = Object.entries(parsed);
            if (entries.length > 0) {
                if (typeof entries[0][1] === "number") {
                    return entries.sort((a, b) => a[1] - b[1]).map(([k]) => k);
                }
                return entries.sort((a, b) => Number(a[0]) - Number(b[0])).map(([, v]) => String(v));
            }
        }
        throw new Error("Invalid classes.json format");
    }

    async function loadModelAndClasses() {
        if (session) return;
        configureOrt();

        const res = await fetch("../models/classes.json");
        if (!res.ok) {
            throw new Error(`classes.json HTTP ${res.status}`);
        }
        classes = parseClasses(await res.json());

        session = await ort.InferenceSession.create("../models/mobilenetv3_hybrid.onnx", {
            executionProviders: ["wasm"],
        });
        inputName = session.inputNames[0];
        outputName = session.outputNames[0];
    }

    async function waitForVideoReady(video) {
        if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) return;
        await new Promise((resolve, reject) => {
            let settled = false;
            const cleanup = () => {
                video.removeEventListener("loadeddata", check);
                video.removeEventListener("loadedmetadata", check);
                clearInterval(poll);
                clearTimeout(timeout);
            };
            const check = () => {
                if (!settled && video.videoWidth > 0 && video.videoHeight > 0) {
                    settled = true;
                    cleanup();
                    resolve();
                }
            };
            const poll = setInterval(check, 50);
            const timeout = setTimeout(() => {
                if (!settled) {
                    settled = true;
                    cleanup();
                    reject(new Error("Webcam video dimensions timed out"));
                }
            }, 5000);
            video.addEventListener("loadeddata", check);
            video.addEventListener("loadedmetadata", check);
        });
    }

    function softmax(logits) {
        let max = -Infinity;
        for (let i = 0; i < logits.length; i++) {
            if (logits[i] > max) max = logits[i];
        }
        const exps = new Float32Array(logits.length);
        let sum = 0;
        for (let i = 0; i < logits.length; i++) {
            const e = Math.exp(logits[i] - max);
            exps[i] = e;
            sum += e;
        }
        for (let i = 0; i < exps.length; i++) exps[i] /= sum;
        return exps;
    }

    function smoothGesture(rawGesture) {
        history.push(rawGesture);
        if (history.length > SMOOTH_FRAMES) history.shift();
        if (history.length < SMOOTH_FRAMES) return "none";
        return history.every(g => g === history[0]) ? history[0] : "none";
    }

    function preprocessFrame() {
        const vw = previewVideo.videoWidth;
        const vh = previewVideo.videoHeight;
        if (!vw || !vh) return false;

        const size = Math.min(vw, vh);
        const sx = (vw - size) / 2;
        const sy = (vh - size) / 2;

        offCtx.save();
        offCtx.translate(INPUT_SIZE, 0);
        offCtx.scale(-1, 1);
        offCtx.drawImage(previewVideo, sx, sy, size, size, 0, 0, INPUT_SIZE, INPUT_SIZE);
        offCtx.restore();

        const pixels = offCtx.getImageData(0, 0, INPUT_SIZE, INPUT_SIZE).data;
        const plane = INPUT_SIZE * INPUT_SIZE;
        for (let i = 0; i < plane; i++) {
            const p = i * 4;
            tensorBuffer[i] = (pixels[p] / 255 - MEAN[0]) / STD[0];
            tensorBuffer[plane + i] = (pixels[p + 1] / 255 - MEAN[1]) / STD[1];
            tensorBuffer[2 * plane + i] = (pixels[p + 2] / 255 - MEAN[2]) / STD[2];
        }
        return true;
    }

    async function runInferenceStep() {
        if (!running) return;
        const t0 = performance.now();

        try {
            if (preprocessFrame()) {
                const inputTensor = new ort.Tensor("float32", tensorBuffer, [1, 3, INPUT_SIZE, INPUT_SIZE]);
                const results = await session.run({ [inputName]: inputTensor });
                const output = results[outputName].data;
                const probs = softmax(output);

                let bestIdx = 0;
                for (let i = 1; i < probs.length; i++) {
                    if (probs[i] > probs[bestIdx]) bestIdx = i;
                }

                const predicted = classes[bestIdx] || "none";
                const confidence = probs[bestIdx];
                const rawGesture = confidence >= CONF_THRESHOLD ? predicted : "none";
                const smoothed = smoothGesture(rawGesture);
                const inferMs = performance.now() - t0;

                webcamLabel.textContent = `${predicted.toUpperCase()} ${Math.round(confidence * 100)}%`;

                if (typeof window.onExternalGesture === "function") {
                    window.onExternalGesture(smoothed, confidence, inferMs);
                }
            }
        } catch (err) {
            console.error("Browser ONNX inference error:", err);
            const msg = (err && err.message ? err.message : "Inference error").slice(0, 28);
            setStatus(`Cam Err: ${msg}`, false);
            webcamLabel.textContent = "AI ERROR";
        }

        if (running) {
            inferTimer = setTimeout(runInferenceStep, INFER_INTERVAL_MS);
        }
    }

    function stopWebcamAI() {
        running = false;
        if (inferTimer) {
            clearTimeout(inferTimer);
            inferTimer = null;
        }
        if (stream) {
            stream.getTracks().forEach(t => t.stop());
            stream = null;
        }
        previewVideo.srcObject = null;
        webcamWrap.classList.add("hidden");
        history = [];
    }

    async function startWebcamAI() {
        if (running || starting) return;
        if (new URLSearchParams(location.search).get("ws") === "1") return;
        starting = true;
        setStatus("Cam: Loading AI...", false);

        try {
            await loadModelAndClasses();
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                throw new Error("Camera API unavailable");
            }
            stream = await navigator.mediaDevices.getUserMedia({
                video: { width: 320, height: 240, facingMode: "user" },
            });
            previewVideo.srcObject = stream;
            await previewVideo.play();
            await waitForVideoReady(previewVideo);

            webcamLabel.textContent = "AI: READY";
            webcamWrap.classList.remove("hidden");
            running = true;
            history = [];
            setStatus("Cam: Browser AI", true);
            runInferenceStep();
        } catch (err) {
            console.error("Failed to start Browser ONNX Webcam AI:", err);
            stopWebcamAI();
            const msg = err && err.name === "NotAllowedError"
                ? "Denied (Keys 1-4)"
                : (err && err.message ? err.message : "Unavailable").slice(0, 24);
            setStatus(`Cam: ${msg}`, false);
        } finally {
            starting = false;
        }
    }

    ["startBtn", "ch1Btn", "ch2Btn", "ch3Btn"].forEach(id => {
        const btn = document.getElementById(id);
        if (btn) btn.addEventListener("click", startWebcamAI);
    });
})();
