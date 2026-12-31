# Vigil of Ash — Real-Time Hand-Gesture Spellcasting Game

A dark-fantasy HTML5 Canvas browser game where you defend Ashenvale from ice wraiths, iron golems, and the Shadow King by casting spells with real-time hand gestures on a webcam—powered by a custom-trained **MobileNetV3-small** classifier running locally on a CPU-only Intel i3 laptop at **4.40 ms/frame (227.4 FPS)**.

🎮 **[Play Vigil of Ash Live in Your Browser](https://seyawidumini.github.io/Vigil_of_Ash/)**

> **[Add your 30–60s demo video or GIF link here once recorded]**

## Why I Built This
Instead of stopping at a Jupyter notebook on a clean Kaggle split, I wanted to build and benchmark a complete end-to-end computer vision pipeline—data collection, domain-shift diagnosis, transfer learning, ONNX export, INT8 quantization experiments, CPU latency profiling, and real-time deployment—on constrained hardware (**Intel i3, 7.7 GB RAM, no dedicated GPU**).

## Spells & Gesture Controls
| Gesture | Spell | In-Game Role |
| --- | --- | --- |
| Open Palm (`palm`) | Fireball | Crushes Frost Wraiths & 🔥 boss weakness |
| Peace Sign (`peace`) | Lightning | Shatters Iron Golems & ⚡ boss weakness |
| Fist (`fist`) | Arcane Shield | Blocks enemies & deflects the Shadow King's Shadow Bolt |
| Thumbs Up (`thumbs_up`) | Heal | Restores +25 HP (4s cooldown) |
| Resting / Empty (`none`) | Idle | Prevents accidental casts between gestures |

*(Keyboard fallback: `A/D` or `←/→` to move, `W/↑` to jump, `1–4` to cast without a webcam.)*

## End-to-End ML Pipeline

### 1. Data Collection & Domain-Shift Fix
- Built an OpenCV capture tool (`collect_data.py`) that center-crops raw `640×480` webcam frames to a square and resizes to `224×224` RGB before drawing any HUD overlays.
- Collected **1,480 training images** (293–299/class) and a separate **310-image webcam test set** (59–65/class) from a different session/lighting.
- **Round 1 (Webcam only):** Fine-tuned MobileNetV3-small on Google Colab T4 GPU. Validation accuracy reached **96.8%**, but the separate webcam test set dropped to **55.16% (171/310)** due to background/lighting domain shift (`peace` recall: `13.6%`, `fist` recall: `38.1%`).
- **Round 2 (Hybrid dataset):** Combined the 1,480 webcam images with **1,250 diverse images** (250/class) from [HaGRID](https://huggingface.co/datasets/ntsrigaud/hagrid-subset) (**2,730 train images total**), plus stronger perspective/crop/color augmentation and label smoothing (`0.05`).
- **Result:** Separate webcam test accuracy jumped **+21.3 percentage points** from **55.16% → 76.45% (237/310)** (`peace` recall `13.6% → 84.7%`, `none` recall `96.9%`), and reached **84.40% (211/250)** on an unseen-people HaGRID test split.

| Baseline (Webcam Only) | Hybrid (Webcam + HaGRID) |
| :---: | :---: |
| [results/confusion_matrix_baseline.png] | [results/confusion_matrix_hybrid.png] |

### 2. Optimization & Honest Intel i3 Benchmarks
Exported the trained PyTorch model to ONNX (`5.82 MB`, max numerical diff `0.000001`), quantized to Dynamic INT8 and Static INT8 (with `per_channel=True` calibrated on 100 training images), and benchmarked all three locally (`benchmark.py`, 20 warmup frames + 3×150 timed runs on Intel i3, 8 logical cores, 7.7 GB RAM):

| Model | Size (MB) | Webcam Test Acc | Mean Latency (ms) | P95 Latency (ms) | Throughput (FPS) | Process RAM (MB) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **FP32 ONNX (Deployed)** | **5.82** | **76.45% (237/310)** | **4.40 ± 0.07** | **6.17** | **227.4** | **260.1** |
| Dynamic INT8 ONNX | 1.62 | 20.97% (65/310) | 59.85 ± 8.00 | 123.17 | 16.7 | 41.2 |
| Static INT8 ONNX (`per_channel`) | 1.79 | 28.71% (89/310) | 10.05 ± 1.02 | 17.08 | 99.5 | 241.8 |

## What Failed & What I Learned
1. **Naive Post-Training Quantization (PTQ) broke MobileNetV3-small:** Even though INT8 cut model size 3.6× (`5.82 MB → 1.62–1.79 MB`), per-tensor Static INT8 collapsed accuracy to `15.48%` and per-channel Static INT8 only recovered to `28.71%`—while running >2× slower than FP32 on this CPU. MobileNetV3-small's depthwise convolutions and Hardswish activations require **Quantization-Aware Training (QAT)** for INT8. Because FP32 ONNX already runs at **4.40 ms (227.4 FPS)**, shipping FP32 ONNX was the clear engineering decision.
2. **Remaining gesture failure mode:** On the webcam test set, spells are rarely confused with each other; most remaining errors are compact gestures (`fist` and `thumbs_up`) being predicted as `none` in dimmer lighting.
3. **Live stability:** Adding a `0.65` confidence threshold, **3-frame consecutive smoothing**, and running inference every 2nd webcam frame eliminated mid-battle flicker while keeping CPU load low.

## What I'd Improve Next
- **Quantization-Aware Training (QAT)** in PyTorch to see if INT8 can retain ~76% accuracy at <2 MB.
- **Hand-crop ROI preprocessing** (detecting the hand bounding box before classification) to further reduce background sensitivity on `fist` and `thumbs_up`.
- **ONNX Runtime Web** port so recruiters can play directly in the browser without running the local Python WebSocket server.

## Deployment / How to Run

### Hosted Browser Version (GitHub Pages)
The hosted version at [https://seyawidumini.github.io/Vigil_of_Ash/](https://seyawidumini.github.io/Vigil_of_Ash/) runs `models/mobilenetv3_hybrid.onnx` **100% client-side in the browser** using **ONNX Runtime Web (WASM, ~53 ms per frame on an Intel i3 CPU)** with zero backend server—just allow webcam access when starting an act (or use keys `1–4` as a fallback).

### Run Locally (Python WebSocket Server)
`gesture_server.py` remains available for local Python WebSocket runs (`?ws=1`):
```bash
python -m venv venv
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt

# 1. Start the live ONNX gesture server (ws://127.0.0.1:8765)
python gesture_server.py

# 2. Open game/index.html?ws=1 in Chrome or Edge and click "Begin Act I"
```