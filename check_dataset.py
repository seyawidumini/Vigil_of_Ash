import os
import random
import cv2
import numpy as np

CLASSES = ["palm", "fist", "peace", "thumbs_up", "none"]
THUMB = 112
SAMPLES_PER_CLASS = 5


def inspect_split(split):
    base = os.path.join("data", split)
    if not os.path.exists(base):
        print(f"\n[{split.upper()}] folder not found yet.")
        return

    print(f"\n[{split.upper()}]")
    total = 0
    bad_files = []

    for cls in CLASSES:
        folder = os.path.join(base, cls)
        files = [f for f in os.listdir(folder) if f.endswith(".jpg")] if os.path.exists(folder) else []
        for f in files:
            img = cv2.imread(os.path.join(folder, f))
            if img is None or img.shape != (224, 224, 3):
                bad_files.append(os.path.join(folder, f))
        total += len(files)
        print(f"  {cls:10s}: {len(files)}")

    print(f"  TOTAL     : {total}")
    if bad_files:
        print(f"  WARNING: {len(bad_files)} unreadable or wrong-size files:", bad_files[:5])
    else:
        print("  All images valid (224x224 RGB).")


def make_preview(split="train"):
    rows = []
    for cls in CLASSES:
        folder = os.path.join("data", split, cls)
        files = [f for f in os.listdir(folder) if f.endswith(".jpg")]
        chosen = random.sample(files, min(SAMPLES_PER_CLASS, len(files)))

        label_tile = np.zeros((THUMB, 120, 3), dtype=np.uint8)
        cv2.putText(label_tile, cls, (10, THUMB // 2 + 6), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 1)

        thumbs = [label_tile]
        for f in chosen:
            img = cv2.imread(os.path.join(folder, f))
            thumbs.append(cv2.resize(img, (THUMB, THUMB)))
        rows.append(np.hstack(thumbs))

    grid = np.vstack(rows)
    cv2.imwrite("dataset_preview.jpg", grid)
    cv2.imshow("Vigil of Ash - Dataset Preview (press any key to close)", grid)
    cv2.waitKey(0)
    cv2.destroyAllWindows()


if __name__ == "__main__":
    inspect_split("train")
    inspect_split("test")
    make_preview("train")