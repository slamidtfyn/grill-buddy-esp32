import asyncio
from bleak import BleakScanner

async def main():
    print("Scanner i 10 sekunder...")
    devices = await BleakScanner.discover(timeout=10.0, return_adv=True)
    for addr, (dev, adv) in devices.items():
        mfg = {f"0x{k:04x}": v.hex() for k, v in adv.manufacturer_data.items()}
        svc = {k: v.hex() for k, v in adv.service_data.items()}
        if not (dev.name or mfg or svc):
            continue
        print(f"{addr} | RSSI:{adv.rssi} | Name:{dev.name or '-'} | MFG:{mfg or '-'} | SVC:{svc or '-'}")

asyncio.run(main())