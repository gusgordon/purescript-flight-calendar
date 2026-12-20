# Flight calendar for PureScript

[Try the offline demo](https://gusgordon.github.io/purescript-flight-calendar/) · [Example itineraries](https://github.com/gusgordon/purescript-flight-calendar/blob/main/demo/samples.json)

A flight leaves Tokyo at 00:15 on November 15 and arrives in Honolulu at 12:35 on **November 14**. The elapsed time is 7 hours and 20 minutes. If you put the two local clock readings on the same calendar, the arrival appears to precede departure.

This library writes one tentative iCalendar event per flight, using absolute times. It works with your own segment records or a selected [Ignav itinerary](https://ignav.com/docs/response-format). Both paths work offline.

## Use your own data

Install with `spago install flight-calendar`. This example makes a calendar file for the fictional flight above.

```purescript
module Example where

import Prelude (bind)
import Data.Either (Either)
import Flight.Calendar (Export, calendar)
import Flight.Calendar.Ignav (readFlights)

options :: Export
options =
  { tripId: "7bc30a90-c6ab-42ca-91f1-ec0619dae10e"
  , createdAt: "2026-12-20T10:00:00Z"
  }

tokyo :: Either String String
tokyo = calendar options
  [ { origin: "HND"
    , destination: "HNL"
    , label: "ZZ432"
    , departure: "2027-11-15T00:15:00+09:00"
    , arrival: "2027-11-14T12:35:00-10:00"
    }
  ]

fromItinerary :: String -> Either String String
fromItinerary json = do
  flights <- readFlights json
  calendar options flights
```

The event runs from `20271114T151500Z` to `20271114T223500Z`. Write the successful result as UTF-8 with its original CRLF line endings and the extension `.ics`. Calendar clients may display these instants in the viewer’s current time zone.

In an app, supply the current creation time and a new opaque ID per trip. Reuse the ID only when exporting the same flights in the same order. The segment position and trip ID form the event UID. Reimport behavior varies by calendar app. Keep names, ticket numbers and booking identifiers out of the ID and flight label.

## Connect a flight search

1. Fetch exact options on your backend. The [flexible search endpoint](https://ignav.com/docs/search) returns an array of legs. The dedicated [one-way](https://ignav.com/docs/one-way) and [round-trip](https://ignav.com/docs/round-trip) endpoints use outbound and optional inbound legs.
2. Let the traveler select **one** result. Pass its JSON to `fromItinerary`. To try the full response, paste a [playground](https://ignav.com/playground) example into the demo and select a result there.
3. Preview the times and connections in your [flight search app](https://ignav.com/docs/solutions/flight-search-apps). A Seattle–London–Paris trip with a change from Heathrow to Gatwick produces two events. The 4h 45m gap in the sample includes the airport transfer.

The decoder reads only the route, marketing carrier, flight number and UTC timestamps. Calendar exports omit prices, booking links and IDs. Every event uses `TENTATIVE`, `PRIVATE` and `TRANSPARENT` so the itinerary leaves time free in scheduling searches. The file is plain text. Keep it private and check the actual booking before traveling.

## What the exporter checks

- Each leg has at least one flight. Airports are three uppercase letters.
- Timestamps use ISO format with whole seconds and either `Z` or an explicit offset. A zero fractional part is also accepted. Missing or invalid times, overlaps and nonpositive flight durations stop the entire export.
- The [iCalendar writer](https://www.rfc-editor.org/rfc/rfc5545) escapes text and folds long lines at UTF-8 character boundaries. It adds no alarms, invitations or remote content.

## Run locally

Use PureScript 0.15.17 and Spago 1.0.6. Run `spago test`. To rebuild the browser demo, put esbuild 0.27.3 on your path and run `node demo/build.mjs` after the tests. Open `docs/index.html` directly to use the bundled demo offline. The sample schedules are synthetic.

MIT license. Bundled dependencies retain their [licenses](https://github.com/gusgordon/purescript-flight-calendar/blob/main/docs/licenses.txt).
