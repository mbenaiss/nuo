# The car (OBD)

Plug a Bluetooth OBD adapter into the car, and your bots know what the engine says: fault codes, the check engine
light, battery, temperatures, fuel and mileage. No SIM card and no Wi-Fi in the car: the iPhone is the link.

| You say | What happens |
| --- | --- |
| "Is everything fine with the car?" | The bot reads `car_history`: the last readings the iPhone took, even with the car parked and you at home. |
| "The engine light is on, what is it?" (in the car) | `obd_codes` reads the codes live and the bot explains them. |
| "Show me the coolant temperature while I rev" | `obd_read` records a few seconds of the values asked for. |
| "Clear the codes" | `obd_clear_codes`, only when you ask, once you know what they were. |

## The adapter

Any OBD adapter that speaks **Bluetooth LE** (an iPhone cannot use the classic Bluetooth ones) and the ELM327
commands:

- **OBDLink CX**: the one to take. Fast, sleeps by itself (under 2 mA) so it can stay plugged in, firmware updates.
  Its serial service is `FFF0` (`FFF1` notify, `FFF2` write). It pairs during its first 5 minutes on power: when iOS
  asks the first time, accept.
- **Vgate iCar Pro BLE**, **vLinker**, and the cheap "ELM327 Bluetooth, iPhone compatible" clones work too (services
  `FFF0`, `FFE0` or `18F0`); they are slower, and a clone that never sleeps can drain the battery of a car left for weeks.

Only the engine's standard data (OBD-II, every petrol car since 2001 and diesel since 2004 in Europe). On a Peugeot,
the body computer (BSI), particle filter, AdBlue, airbag and ABS need a garage tool or a PSA-specific app: no bot sees them.

## Setting it up

1. Plug the adapter into the OBD socket (on a Peugeot 2008, under the dashboard on the driver's left) and turn the
   ignition on.
2. In Nuo, Settings › Bot access › Car (OBD): turn it on and allow Bluetooth.
3. With Nuo open on the iPhone in the car, ask a bot to read the car. The iPhone finds the adapter (by its name: OBD,
   OBDLink, ELM, Vgate, vLinker…), keeps it, and shows it under Car (OBD), where "Forget" makes it look again.

Close other OBD apps (Car Scanner, OBDLink): an adapter talks to one app at a time.

## Automatic readings

Once the adapter is known, the iPhone keeps a Bluetooth connection request to it (`bluetooth-central` background
mode, with state restoration): iOS connects by itself as soon as the iPhone is in the car with the adapter awake, and
wakes Nuo, even closed, for a reading. At most one every 20 minutes:

- the codes (stored, pending, permanent), the check engine light and how many codes, the VIN, the battery voltage;
- coolant, oil, intake and outside temperatures, engine speed, load, fuel level, fuel trims, pressures, distance and
  time since the codes were cleared, mileage when the car gives it (PID A6; many cars do not).

With the ignition off, only the battery's resting voltage is kept (`ignition: "off"`). Readings wait on the iPhone (500
at most) while there is no network or the phone is locked, and leave with the next one. Every `obd_read` and
`obd_codes` answer goes to the history too.

The gateway keeps the last 3,000 in `data/car-log.json`. A code that was not there in the previous reading, or the
check engine light coming on, sends a notification to your devices.

iOS gives a woken app about 30 s: the reading is taken at the start of the drive, not during it. For values while
driving, ask a bot with `obd_read`.

## For developers

- iOS: `ios/Nuo/Features/DeviceTools/CarOBDTools.swift` (Bluetooth, the adapter's commands, the readings and their
  queue), `OBDDecoding.swift` (pure: PIDs, trouble codes, VIN, the adapter's answers; tested in `NuoMacTests`).
  Start-up: `ATZ`, `ATE0`, `ATL0`, `ATS0`, `ATH0`, `ATAT1`, `ATSP0`, then `0100`… for the supported PIDs, `ATDPN`.
- Gateway: device tools in `gateway/src/device/tools.ts`, history in `gateway/src/car/`
  ([protocol](protocol.md#device-tools)).
