# FloriCare ESP32 hardware starter

## First milestone: DHT22

This MicroPython program reads air temperature and humidity from a DHT22 module connected to the ESP32. The board in the project photos labels GPIO 4 as P4; the program uses GPIO 4.

## Connect the sensor

Unplug the ESP32 from USB before changing wires. Match the labels printed on your module:

| DHT22 module | ESP32 board | Purpose |
| --- | --- | --- |
| D0 or DO | P4 (GPIO 4) | Sensor data |
| - | GND | Ground |
| + | 3V3 | 3.3 V power |

Do not connect the sensor's + pin to 5 V.

## Run it in Thonny

1. Connect the DHT22 and plug in the ESP32.
2. In Thonny, choose the MicroPython (ESP32) interpreter and the ESP32's COM port.
3. If Thonny shows a connection error, stop there and fix the connection before pressing Run.
4. When Thonny connects successfully, open main.py and press Run. Readings should appear in the Shell about every two seconds.

The board must have MicroPython firmware installed. A connection error can mean Thonny cannot reach the board yet; it does not mean the program ran.

## Later hardware work

This starter reads only the DHT22. DS18B20 root temperature, capacitive soil moisture, and EIS measurements still need to be added.
