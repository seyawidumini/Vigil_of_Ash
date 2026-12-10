import os
import random
import cv2
import numpy as np
from onnxruntime.quantization import (
    CalibrationDataReader,
    QuantFormat,
    QuantType,
    quant_pre_process,
    quantize_dynamic,
    quantize_static,
)

FP32_MODEL = "models/mobilenetv3_hybrid.onnx"
PREP_MODEL = "models/mobilenetv3_hybrid_prep.onnx"
DYN_INT8_MODEL = "models/mobilenetv3_hybrid_int8_dynamic.onnx"
STATIC_INT8_MODEL = "models/mobilenetv3_hybrid_int8_static.onnx"

MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)


def preprocess(img_path):
    img = cv2.imread(img_path)
    img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    img = cv2.resize(img, (224, 224), interpolation=cv2.INTER_AREA)
    arr = img.astype(np.float32) / 255.0
    arr = (arr - MEAN) / STD
    arr = np.transpose(arr, (2, 0, 1))  # HWC -> CHW
    return np.expand_dims(arr, axis=0)  # (1, 3, 224, 224)


class GestureCalibrationReader(CalibrationDataReader):
    def __init__(self, train_dir="data/train", per_class=20, seed=42):
        rng = random.Random(seed)
        paths = []
        for cls in sorted(os.listdir(train_dir)):
            folder = os.path.join(train_dir, cls)
            if not os.path.isdir(folder):
                continue
            files = [os.path.join(folder, f) for f in os.listdir(folder) if f.endswith(".jpg")]
            paths.extend(rng.sample(files, min(per_class, len(files))))
        self.paths = paths
        self.idx = 0

    def get_next(self):
        if self.idx >= len(self.paths):
            return None
        tensor = preprocess(self.paths[self.idx])
        self.idx += 1
        return {"input": tensor}


def size_mb(path):
    return os.path.getsize(path) / (1024 * 1024)


def main():
    print("1. Pre-processing ONNX graph for quantization...")
    quant_pre_process(FP32_MODEL, PREP_MODEL)

    print("2. Creating Dynamic INT8 model...")
    quantize_dynamic(
        model_input=PREP_MODEL,
        model_output=DYN_INT8_MODEL,
        weight_type=QuantType.QUInt8,
    )

    print("3. Creating Static INT8 model (per-channel, calibrating on 100 train images)...")
    reader = GestureCalibrationReader("data/train", per_class=20, seed=42)
    quantize_static(
        model_input=PREP_MODEL,
        model_output=STATIC_INT8_MODEL,
        calibration_data_reader=reader,
        quant_format=QuantFormat.QDQ,
        activation_type=QuantType.QUInt8,
        weight_type=QuantType.QInt8,
        per_channel=True,
    )

    if os.path.exists(PREP_MODEL):
        os.remove(PREP_MODEL)

    print("\nModel sizes:")
    print(f"  FP32 ONNX        : {size_mb(FP32_MODEL):.2f} MB")
    print(f"  Dynamic INT8 ONNX: {size_mb(DYN_INT8_MODEL):.2f} MB")
    print(f"  Static INT8 ONNX : {size_mb(STATIC_INT8_MODEL):.2f} MB")


if __name__ == "__main__":
    main()