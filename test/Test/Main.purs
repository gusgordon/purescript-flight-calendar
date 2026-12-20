module Test.Main where

import Prelude

import Data.Either (Either(..), isLeft)
import Data.Foldable (all)
import Data.String (Pattern(..), contains)
import Effect (Effect)
import Effect.Console (log)
import Flight.Calendar (calendar)
import Flight.Calendar.Ignav (readFlights)
import Test.Assert (assert)

main :: Effect Unit
main = do
  let
    options = { tripId: "sample-0001", createdAt: "2026-12-20T00:00:00Z" }
    west =
      { origin: "HND"
      , destination: "HNL"
      , label: "ZZ432"
      , departure: "2027-11-15T00:15:00+09:00"
      , arrival: "2027-11-14T12:35:00-10:00"
      }
    export = calendar options
    dedicated = """{"outbound":{"segments":[{"departure_airport":"HND","arrival_airport":"HNL","departure_time_utc":"2027-11-14T15:15:00Z","arrival_time_utc":"2027-11-14T22:35:00Z","marketing_carrier_code":"ZZ","flight_number":"432"}]},"inbound":null}"""
    multi = """{"legs":[{"segments":[{"departure_airport":"HND","arrival_airport":"HNL","departure_time_utc":"2027-11-14T15:15:00Z","arrival_time_utc":"2027-11-14T22:35:00Z","marketing_carrier_code":"ZZ","flight_number":"432"}]}]}"""
    fields = [ "DTSTART:20271114T151500Z", "DTEND:20271114T223500Z", "STATUS:TENTATIVE", "TRANSP:TRANSPARENT" ]
  case export [ west ] of
    Left _ -> assert false
    Right content -> do
      assert (all (\line -> contains (Pattern (line <> "\r\n")) content) fields)
      assert ((readFlights multi >>= export) == Right content)
      assert ((readFlights dedicated >>= export) == Right content)
  assert (isLeft (readFlights """{"legs":[{"segments":[]},{"segments":[]}]}"""))
  assert (isLeft (readFlights """{"itineraries":[]}"""))
  assert (isLeft (export []))
  assert (isLeft (export [ west, west ]))
  assert (isLeft (export [ west { arrival = west.departure } ]))
  assert (isLeft (export [ west { departure = "2027-02-29T01:00:00Z" } ]))
  assert (isLeft (export [ west { departure = "2027-11-14T00:00:00" } ]))
  assert (isLeft (export [ west { origin = "HND\r\nURL:x" } ]))
  assert (isLeft (calendar (options { tripId = "hello-xx\r\nURL:x" }) [ west ]))
  case export [ west { label = "A;B,C\\D\r\nATTENDEE:x" } ] of
    Left _ -> assert false
    Right content -> assert (contains (Pattern "A\\;B\\,C\\\\D ATTENDEE:x") content)
  log "Calendar and itinerary checks passed."
