"""Read air temperature and humidity from the FloriCare DHT22 sensor."""

from machine import Pin
import dht
import time


# The photographed ESP32 board labels GPIO 4 as P4.
DHT22_GPIO = 4
sensor = dht.DHT22(Pin(DHT22_GPIO))

print("FloriCare DHT22 monitor started")
print("Reading every two seconds")

while True:
    try:
        sensor.measure()
        temperature_c = sensor.temperature()
        humidity_percent = sensor.humidity()

        print("Air temperature:", temperature_c, "C")
        print("Air humidity:", humidity_percent, "%")
        print("---")
    except OSError as error:
        print("Could not read the DHT22. Check its connections.")
        print("Sensor error:", error)

    # DHT22 readings must be spaced by at least two seconds.
    time.sleep(2)
