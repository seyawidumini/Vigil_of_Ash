CPU: Intel64 Family 6 Model 186 Stepping 3, GenuineIntel (8 logical cores) | RAM: 7.7 GB

| Model | Size (MB) | Webcam Test Acc | Mean Latency (ms) | P95 Latency (ms) | Throughput (FPS) | Process RAM (MB) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| FP32 ONNX | 5.82 | 76.45% (237/310) | 4.40 ± 0.07 | 6.17 | 227.4 | 260.1 |
| Dynamic INT8 ONNX | 1.62 | 20.97% (65/310) | 59.85 ± 8.00 | 123.17 | 16.7 | 41.2 |
| Static INT8 ONNX | 1.79 | 28.71% (89/310) | 10.05 ± 1.02 | 17.08 | 99.5 | 241.8 |
