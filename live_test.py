import collections
import json
import time
import cv2
import numpy as np
import onnxruntime as ort

MODEL_PATH = "models/mobilenetv3_hybrid.onnx"
CLASSES_PATH = "models/classes.json"

SPELLS = {
    "palm": ("FIREBALL", (0, 120, 255)),
    "fist": ("SHIELD", (255, 180, 60)),
    "peace": ("LIGHTNING", (255, 255, 100)),
    "thumbs_up": ("HEAL", (80, 255, 120)),
    "none": ("IDLE", (180, 180, 180)),
}

MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)

CONF_THRESHOLD = 0.65
SMOOTH_FRAMES = 3
INFER_EVERY_N = 2  # run model every 2nd frame to save CPU for the game


def softmax(x):
    e = np.exp(x - np.max(x))
    return e / e.sum()


def preprocess_crop(crop_bgr):
    rgb = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2RGB)
    resized = cv2.resize(rgb, (224, 224), interpolation=cv2.INTER_AREA)
    arr = resized.astype(np.float32) / 255.0
    arr = (arr - MEAN) / STD
    arr = np.transpose(arr, (2, 0, 1))
    return np.expand_dims(arr, axis=0)


def main():
    with open(CLASSES_PATH) as f:
        classes = json.load(f)

    session = ort.InferenceSession(MODEL_PATH, providers=["CPUExecutionProvider"])
    input_name = session.get_inputs()[0].name

    cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        print("Error: Could not open webcam.")
        return

    history = collections.deque(maxlen=SMOOTH_FRAMES)
    active_gesture = "none"
    raw_label, raw_conf, infer_ms = "none", 0.0, 0.0
    frame_idx = 0
    prev_time = time.perf_counter()
    fps = 0.0

    print("Live test running! Try casting gestures inside the box. Press 'q' to quit.")

    while True:
        ret, frame = cap.read()
        if not ret:
            break

        frame = cv2.flip(frame, 1)
        h, w = frame.shape[:2]
        side = min(h, w)
        x1, y1 = (w - side) // 2, (h - side) // 2
        crop = frame[y1 : y1 + side, x1 : x1 + side]

        frame_idx += 1
        if frame_idx % INFER_EVERY_N == 0:
            tensor = preprocess_crop(crop)
            t0 = time.perf_counter()
            logits = session.run(None, {input_name: tensor})[0][0]
            infer_ms = (time.perf_counter() - t0) * 1000.0

            probs = softmax(logits)
            best_idx = int(np.argmax(probs))
            raw_conf = float(probs[best_idx])
            raw_label = classes[best_idx] if raw_conf >= CONF_THRESHOLD else "none"

            history.append(raw_label)
            if len(history) == SMOOTH_FRAMES and len(set(history)) == 1:
                active_gesture = history[0]

        now = time.perf_counter()
        fps = 0.9 * fps + 0.1 * (1.0 / max(now - prev_time, 1e-6))
        prev_time = now

        spell_name, color = SPELLS[active_gesture]
        cv2.rectangle(frame, (x1, y1), (x1 + side, y1 + side), color, 2)
        cv2.putText(frame, f"SPELL: {spell_name}", (15, 40), cv2.FONT_HERSHEY_SIMPLEX, 1.0, color, 3)
        cv2.putText(
            frame,
            f"Raw: {raw_label} ({raw_conf*100:.0f}%) | Infer: {infer_ms:.1f} ms | Cam FPS: {fps:.1f}",
            (15, h - 15),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.55,
            (230, 230, 230),
            1,
        )

        cv2.imshow("Vigil of Ash - Live Model Test (press 'q' to quit)", frame)
        if cv2.waitKey(1) & 0xFF == ord("q"):
            break

    cap.release()
    cv2.destroyAllWindows()


if __name__ == "__main__":
    main()