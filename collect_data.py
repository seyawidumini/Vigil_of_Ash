import argparse
import os
import time
import cv2

CLASSES = {
    "1": "palm",       # fireball
    "2": "fist",       # shield
    "3": "peace",      # lightning
    "4": "thumbs_up",  # heal
    "5": "none",       # resting hand / empty background
}

IMG_SIZE = 224
CAPTURE_INTERVAL = 0.25  # seconds between auto-saved frames


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--split", choices=["train", "test"], default="train")
    args = parser.parse_args()

    base_dir = os.path.join("data", args.split)
    counts = {}
    for cls in CLASSES.values():
        folder = os.path.join(base_dir, cls)
        os.makedirs(folder, exist_ok=True)
        counts[cls] = len([f for f in os.listdir(folder) if f.endswith(".jpg")])

    cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        print("Error: Could not open webcam.")
        return

    current_class = "palm"
    capturing = False
    last_save_time = 0.0

    print(f"Saving to: {base_dir}")
    print("Keys: [1-5] switch class | [Space] start/stop auto-capture | [s] save 1 frame | [q] quit")

    while True:
        ret, frame = cap.read()
        if not ret:
            print("Error: Failed to grab frame.")
            break

        frame = cv2.flip(frame, 1)
        h, w = frame.shape[:2]
        side = min(h, w)
        x1 = (w - side) // 2
        y1 = (h - side) // 2

        # Crop a clean square BEFORE drawing any overlay text
        crop = frame[y1 : y1 + side, x1 : x1 + side]

        now = time.time()
        should_save = capturing and (now - last_save_time >= CAPTURE_INTERVAL)

        key = cv2.waitKey(1) & 0xFF
        if key == ord("q"):
            break
        elif chr(key) in CLASSES:
            current_class = CLASSES[chr(key)]
            capturing = False
        elif key == ord(" "):
            capturing = not capturing
        elif key == ord("s"):
            should_save = True

        if should_save:
            resized = cv2.resize(crop, (IMG_SIZE, IMG_SIZE), interpolation=cv2.INTER_AREA)
            filename = f"{current_class}_{int(now * 1000)}.jpg"
            save_path = os.path.join(base_dir, current_class, filename)
            cv2.imwrite(save_path, resized, [cv2.IMWRITE_JPEG_QUALITY, 90])
            counts[current_class] += 1
            last_save_time = now

        # Draw preview box and status text on a copy
        display = frame.copy()
        box_color = (0, 255, 0) if capturing else (255, 255, 255)
        cv2.rectangle(display, (x1, y1), (x1 + side, y1 + side), box_color, 2)

        status = "CAPTURING" if capturing else "PAUSED"
        cv2.putText(
            display,
            f"[{args.split.upper()}] Class: {current_class} ({counts[current_class]}) | {status}",
            (10, 30),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.65,
            box_color,
            2,
        )
        cv2.putText(
            display,
            "1:palm  2:fist  3:peace  4:thumbs_up  5:none | Space:rec  s:snap  q:quit",
            (10, h - 15),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.5,
            (220, 220, 220),
            1,
        )

        cv2.imshow("Vigil of Ash - Data Collector", display)

    cap.release()
    cv2.destroyAllWindows()
    print("Final counts:", counts)


if __name__ == "__main__":
    main()