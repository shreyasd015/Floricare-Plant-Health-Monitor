# FloriCare hardware wiring: first sensor

Disconnect the ESP32 USB cable before connecting or moving wires. Match the printed labels on the sensor module and board; wire colors can vary.

| DHT22 module pin | ESP32 board pin | Connection |
| --- | --- | --- |
| D0 or DO | P4 (GPIO 4) | Data |
| - | GND | Ground |
| + | 3V3 | 3.3 V power |

Do not connect the module's + pin to 5 V. In Thonny, select MicroPython (ESP32) and the ESP32 COM port. Run hardware/main.py only after Thonny successfully connects to the board.
