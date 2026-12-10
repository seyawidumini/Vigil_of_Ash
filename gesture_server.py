import asyncio
import collections
import json
import threading
import time
import cv2
import numpy as np
import onnxruntime as ort
import websockets

MODEL_PATH = "models/mobilenetv3_hybrid.onnx"
CLASSES_PATH = "models/classes.json"
HOST = "127.0.0.1"
PORT = 8765

GESTURE_TO_SPELL = {
    "palm": "fireball",
    "fist": "shield",
    "peace": "lightning",
    "thumbs_up": "heal",
    "none": "idle",
}

MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)

CONF_THRESHOLD = 0.65
SMOOTH_FRAMES = 3
INFER_EVERY_N = 2

# Shared state updated by the camera loop and streamed to the browser
state = {"gesture": "none", "spell": "idle", "confidence": 0.0, "infer_ms": 0.0}
state_lock = threading.Lock()
running = True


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


async def ws_handler(websocket):
    print("Browser game connected!")
    try:
        while running:
            with state_lock:
                payload = json.dumps(state)
            await websocket.send(payload)
            await asyncio.sleep(0.05)  # 20 updates/sec
    except websockets.exceptions.ConnectionClosed:
        print("Browser game disconnected.")


async def start_ws_server():
    async with websockets.serve(ws_handler, HOST, PORT):
        print(f"Gesture WebSocket server listening on ws://{HOST}:{PORT}")
        while running:
            await asyncio.sleep(0.2)


def main():
    global running
    with open(CLASSES_PATH) as f:
        classes = json.load(f)

    session = ort.InferenceSession(MODEL_PATH, providers=["CPUExecutionProvider"])
    input_name = session.get_inputs()[0].name

    # Run WebSocket server in background thread so OpenCV stays on main thread (best on Windows)
    ws_thread = threading.Thread(target=lambda: asyncio.run(start_ws_server()), daemon=True)
    ws_thread.start()

    cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        print("Error: Could not open webcam.")
        running = False
        return

    history = collections.deque(maxlen=SMOOTH_FRAMES)
    active_gesture = "none"
    frame_idx = 0

    print("Camera active. Keep this window open while playing (press 'q' in preview window to stop).")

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
            conf = float(probs[best_idx])
            raw_label = classes[best_idx] if conf >= CONF_THRESHOLD else "none"

            history.append(raw_label)
            if len(history) == SMOOTH_FRAMES and len(set(history)) == 1:
                active_gesture = history[0]

            with state_lock:
                state["gesture"] = active_gesture
                state["spell"] = GESTURE_TO_SPELL[active_gesture]
                state["confidence"] = round(conf, 3)
                state["infer_ms"] = round(infer_ms, 2)

        # Compact preview window so it fits neatly beside your browser game
        cv2.rectangle(frame, (x1, y1), (x1 + side, y1 + side), (180, 120, 255), 2)
        cv2.putText(
            frame,
            f"Spell: {GESTURE_TO_SPELL[active_gesture].upper()}",
            (10, 32),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.9,
            (255, 220, 140),
            2,
        )
        small = cv2.resize(frame, (320, 240))
        cv2.imshow("Vigil of Ash - Gesture Cam (q to quit)", small)

        if cv2.waitKey(1) & 0xFF == ord("q"):
            break

    running = False
    cap.release()
    cv2.destroyAllWindows()


if __name__ == "__main__":
    main()