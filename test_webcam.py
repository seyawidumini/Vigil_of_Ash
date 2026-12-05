import cv2

cap = cv2.VideoCapture(0)

if not cap.isOpened():
    print("Error: Could not open webcam.")
    exit()

printed_info = False

while True:
    ret, frame = cap.read()
    if not ret:
        print("Error: Failed to grab frame.")
        break

    if not printed_info:
        h, w = frame.shape[:2]
        print(f"Webcam working! Resolution: {w}x{h}")
        printed_info = True

    # Mirror the image so moving your hand feels natural
    frame = cv2.flip(frame, 1)

    cv2.imshow("Vigil of Ash - Webcam Test (press 'q' to quit)", frame)

    if cv2.waitKey(1) & 0xFF == ord("q"):
        break

cap.release()
cv2.destroyAllWindows()