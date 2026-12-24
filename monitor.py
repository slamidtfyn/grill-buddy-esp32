import asyncio
from bleak import BleakScanner

TARGET = "AB:BC:DD:01:45:DE"

def cb(dev, adv):
    if dev.address.upper() == TARGET:
        raw = adv.manufacturer_data.get(0x55aa, b"")
        print(f"HEX:{raw.hex()} | TXT:{raw.decode('ascii', errors='ignore')}")

async def main():
    scanner = BleakScanner(detection_callback=cb)
    await scanner.start()
    print("Lytter i 15 sek - varm spidsen op...")
    await asyncio.sleep(15)
    await scanner.stop()

asyncio.run(main())
