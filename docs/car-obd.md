# The car (OBD)

Plug a Bluetooth OBD adapter into the car, and your bots get its full diagnosis: the engine's fault codes, freeze frame
and self-tests, every sensor it gives, and on a Peugeot, Citroën, DS or Opel the fault codes of every other computer
(BSI, ABS, airbag, gearbox, AdBlue…). No SIM card and no Wi-Fi in the car: the iPhone is the link.

| You say | What happens |
| --- | --- |
| "Is everything fine with the car?" | The bot reads `car_history`: the last readings the iPhone took, even with the car parked and you at home. |
| "The engine light is on, what is it?" (in the car) | `obd_codes` reads the codes, the freeze frame and the readiness live, and the bot explains them. |
| "Any fault anywhere?" | `obd_modules` reads the codes of every computer of a PSA car. |
| "Is the particle filter fine?" | `obd_read` (pressure drop, temperatures) and `obd_tests` (the engine's own test results and their limits). |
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

## What is read

- **The engine, on every car** (OBD-II, petrol since 2001 and diesel since 2004 in Europe): fault codes stored,
  pending and permanent; the freeze frame; the readiness of each self-test; every standard sensor the car supports
  (about 90: temperatures, pressures, boost, trims, every oxygen sensor, EGR, particle filter, NOx, AdBlue level…);
  mode 06 self-test results with their limits (CAN cars).
- **The other computers, on a PSA car** (VIN `VF3`, `VF7`, `VR3`, `VR7`, `VR1`, `VXK`, `VXE`): BSI, ABS / ESP,
  airbag, gearbox, instrument cluster, steering, AdBlue (SCR), particle filter additive, telematics. Their fault codes
  only, by UDS `19 02 09` or KWP `17 FF 00` at the diagnostic ids of
  [arduino-psa-diag's ECU list](https://github.com/ludwig-v/arduino-psa-diag/blob/master/ECU_LIST.md). Nothing is
  written to them, and a computer missing from the car just does not answer.
- **Not read:** PSA's own live values (soot load of the filter, AdBlue quality…), whose identifiers PSA does not
  publish; they would need Diagbox's tables.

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
wakes Nuo, even closed, for a reading. At most one every 20 minutes, and it is the whole diagnosis: everything listed
above, every computer and the self-tests included.

With the ignition off, only the battery's resting voltage is kept (`ignition: "off"`). Readings wait on the iPhone (500
at most) while there is no network or the phone is locked, and leave with the next one. Every `obd_read` and
`obd_codes` answer goes to the history too.

The gateway keeps the last 3,000 in `data/car-log.json`. A code that was not there in the previous reading, or the
check engine light coming on, sends a notification to your devices.

The reading is taken when the iPhone connects, at the start of the drive. For values while driving, ask a bot with
`obd_read`.

## For developers

- iOS: `ios/Nuo/Features/DeviceTools/CarOBDTools.swift` (Bluetooth, the adapter's commands, the readings and their
  queue), `OBDDecoding.swift` (pure: PIDs, trouble codes, VIN, the adapter's answers; tested in `NuoMacTests`).
  Start-up: `ATZ`, `ATE0`, `ATL0`, `ATS0`, `ATH0`, `ATAT1`, `ATSP0`, then `0100`… for the supported PIDs, `ATDPN`,
  `0902`. A computer: `ATSH<request id>`, `ATCRA<response id>`, `190209` (then `17FF00` if refused), and back to
  `ATCRA`, `ATSH7DF`.
- Gateway: device tools in `gateway/src/device/tools.ts`, history in `gateway/src/car/`
  ([protocol](protocol.md#device-tools)).
