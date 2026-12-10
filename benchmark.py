import gc
import json
import os
import platform
import time
import cv2
import numpy as np
import onnxruntime as ort
import psutil

MODELS = [
    ("FP32 ONNX", "models/mobilenetv3_hybrid.onnx"),
    ("Dynamic INT8 ONNX", "models/mobilenetv3_hybrid_int8_dynamic.onnx"),
    ("Static INT8 ONNX", "models/mobilenetv3_hybrid_int8_static.onnx"),
]

TEST_DIR = "data/test"
CLASSES_PATH = "models/classes.json"
MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)

WARMUP_RUNS = 20
BENCH_RUNS = 150
TRIALS = 3


def preprocess(img_path):
    img = cv2.imread(img_path)
    img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    img = cv2.resize(img, (224, 224), interpolation=cv2.INTER_AREA)
    arr = img.astype(np.float32) / 255.0
    arr = (arr - MEAN) / STD
    arr = np.transpose(arr, (2, 0, 1))
    return np.expand_dims(arr, axis=0)


def load_test_set(classes):
    samples = []
    for idx, cls in enumerate(classes):
        folder = os.path.join(TEST_DIR, cls)
        for f in sorted(os.listdir(folder)):
            if f.endswith(".jpg"):
                samples.append((preprocess(os.path.join(folder, f)), idx))
    return samples


def benchmark_model(name, path, test_samples):
    proc = psutil.Process(os.getpid())
    size_mb = os.path.getsize(path) / (1024 * 1024)

    session = ort.InferenceSession(path, providers=["CPUExecutionProvider"])
    input_name = session.get_inputs()[0].name

    # 1. Exact accuracy on all 310 test images
    correct = 0
    for tensor, label in test_samples:
        logits = session.run(None, {input_name: tensor})[0]
        if int(np.argmax(logits, axis=1)[0]) == label:
            correct += 1
    acc_pct = 100.0 * correct / len(test_samples)

    # 2. Warmup
    sample_tensor = test_samples[0][0]
    for _ in range(WARMUP_RUNS):
        session.run(None, {input_name: sample_tensor})

    # 3. Repeated latency trials
    trial_means, all_times_ms = [], []
    for _ in range(TRIALS):
        times_ms = []
        for _ in range(BENCH_RUNS):
            t0 = time.perf_counter()
            session.run(None, {input_name: sample_tensor})
            times_ms.append((time.perf_counter() - t0) * 1000.0)
        trial_means.append(float(np.mean(times_ms)))
        all_times_ms.extend(times_ms)

    mean_ms = float(np.mean(trial_means))
    std_ms = float(np.std(trial_means))
    p95_ms = float(np.percentile(all_times_ms, 95))
    fps = 1000.0 / mean_ms
    rss_mb = proc.memory_info().rss / (1024 * 1024)

    del session
    gc.collect()

    return {
        "name": name,
        "size_mb": size_mb,
        "acc_pct": acc_pct,
        "correct": correct,
        "total": len(test_samples),
        "mean_ms": mean_ms,
        "std_ms": std_ms,
        "p95_ms": p95_ms,
        "fps": fps,
        "rss_mb": rss_mb,
    }


def main():
    with open(CLASSES_PATH) as f:
        classes = json.load(f)

    total_ram_gb = psutil.virtual_memory().total / (1024 ** 3)
    print(f"CPU: {platform.processor()} ({os.cpu_count()} logical cores)")
    print(f"RAM: {total_ram_gb:.1f} GB | Test images: loading...")
    test_samples = load_test_set(classes)
    print(f"Loaded {len(test_samples)} test images. Running {TRIALS}x{BENCH_RUNS} inferences per model...\n")

    rows = []
    for name, path in MODELS:
        print(f"Benchmarking {name}...")
        rows.append(benchmark_model(name, path, test_samples))

    header = (
        "| Model | Size (MB) | Webcam Test Acc | Mean Latency (ms) | P95 Latency (ms) | Throughput (FPS) | Process RAM (MB) |\n"
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: |"
    )
    lines = [header]
    for r in rows:
        lines.append(
            f"| {r['name']} | {r['size_mb']:.2f} | {r['acc_pct']:.2f}% ({r['correct']}/{r['total']}) | "
            f"{r['mean_ms']:.2f} ± {r['std_ms']:.2f} | {r['p95_ms']:.2f} | {r['fps']:.1f} | {r['rss_mb']:.1f} |"
        )

    table = "\n".join(lines)
    print("\n" + table)

    os.makedirs("results", exist_ok=True)
    with open("results/benchmark_results.md", "w", encoding="utf-8") as f:
        f.write(f"CPU: {platform.processor()} ({os.cpu_count()} logical cores) | RAM: {total_ram_gb:.1f} GB\n\n")
        f.write(table + "\n")
    print("\nSaved table to results/benchmark_results.md")


if __name__ == "__main__":
    main()