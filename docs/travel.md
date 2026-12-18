# Trips

Nuo follows your flights and trains the way it follows your parcels. It finds them in your booking mails, asks for their
status as the departure comes near, pushes what changes, and puts them in the agenda so that the iPhone tells you when
to leave for the station or the airport.

| You get | When |
| --- | --- |
| « 🚄 Voyage repéré dans tes mails : TGV INOUI 6609 » | A booking mail arrives (or within 30 minutes of it). |
| « ✈️ AF 7700 : retard de 35 min, porte B12 » | A delay changes by 10 minutes or more, a gate or a platform is given, boarding starts. |
| « 🚄 TGV INOUI 6609 : annulé » | The flight or the train is cancelled (or diverted). |
| « Partir maintenant pour ✈️ AF 7700 · ORY → NCE » | Time to leave so as to be at the airport 2 h before a flight, at the station 20 min before a train. |

## Where trips come from

- **Your mails.** Every 30 minutes the gateway reads the booking mails of the Google accounts connected with Gmail
  (Settings › Connectors): the last 30 days the first time, then the last 3 days. It reads each mail once, on the
  gateway, with no bot and no model. The schema.org markup that airlines and SNCF Connect put in their mails for Gmail
  (`FlightReservation`, `TrainReservation`) comes first; without it, a train number (TGV INOUI, OUIGO, Intercités,
  TER, Eurostar…) or a flight number near a date and a departure time is taken, with the stations or airports around
  it. A trip already gone or more than a year away is left out. `NUO_TRIPS_MAIL_SCAN=0` turns the reading off.
- **A bot.** « Suis mon vol AF 7700 vendredi à 10 h 05 », or a mail the scan missed: the bot calls `trip_track`
  (`trip_mail_scan` reads the mails now, `trip_list` says what is followed). The same number on the same day is
  completed, never doubled.
- **The app or a script.** `POST /api/trips` ([protocol](protocol.md#scanning-and-parcels)).

Trips are rows of the « Voyages » collection (table `voyages`, view `v_voyages`), in the data tab with their history.

## Status

| Kind | Source | Key |
| --- | --- | --- |
| Flights | AeroDataBox: status, expected times, terminal, gate | `NUO_AERODATABOX_KEY`, from RapidAPI (default) or API.Market (`NUO_AERODATABOX_HOST=prod.api.market`) |
| Trains | SNCF's open API (Navitia): delays and cancellations of SNCF trains, with the operator's message | `NUO_SNCF_API_KEY`, free, from numerique.sncf.com/startup/api |

Both keys are pasted in the apps, Settings › Connectors.

A trip is asked from 48 h before its departure: every 3 h, every 20 minutes in the last 6 h, every 30 minutes under
way, until it arrives. A flight costs about 35 calls; mind the quota of a free plan. Without a key, a trip keeps its
scheduled times, stays in the agenda and still gets its « Partir maintenant ». SNCF's API does not give platforms: they
are only known at the station.

## Leave now

Each trip is an agenda item (`kind: "trip"`) at its departure place. The iPhone's « Partir maintenant » (Calendar
settings) computes the MapKit travel time from your origin place and aims at `arriveBy` instead of the departure:
2 h before a flight's scheduled time (check-in and bag drop close on the timetable, whatever the delay), 20 minutes
before a train's expected time (a late train lets you leave later). When a calendar already shows the trip (the event
an airline or Gmail adds), that event gets the trip's `arriveBy` and the trip is not shown twice.
