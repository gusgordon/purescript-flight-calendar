-- | Turn one proposed trip into a UTF-8 calendar file with one event per flight.
-- | The two instants use absolute time, even when the local arrival date goes
-- | backwards. For a complete example see the
-- | [flight export demo](https://gusgordon.github.io/purescript-flight-calendar/).
module Flight.Calendar (Flight, Export, calendar) where

import Prelude

import Data.Array (drop, null, zipWith)
import Data.Either (Either(..))
import Data.Foldable (or)
import Data.String (joinWith, trim)
import Data.TraversableWithIndex (traverseWithIndex)

-- | Three-letter airport codes, a display label (possibly empty) and two
-- | timestamps. Use whole seconds and an explicit Z or numeric offset.
-- | For example, from the [flight response](https://ignav.com/docs/response-format)
-- | take departure_time_utc and arrival_time_utc, even for an overnight flight.
type Flight =
  { origin :: String
  , destination :: String
  , label :: String
  , departure :: String
  , arrival :: String
  }

-- | Use a fresh opaque trip ID such as a random UUID, without personal or
-- | booking data. Reusing it for the same ordered flights keeps event IDs
-- | stable. Pass the creation time as an absolute timestamp.
type Export = { tripId :: String, createdAt :: String }

foreign import utc :: String -> String
foreign import validId :: String -> Boolean
foreign import airport :: String -> Boolean
foreign import summary :: String -> String

-- | Render an [iCalendar](https://www.rfc-editor.org/rfc/rfc5545) file, including
-- | the final CRLF. Every event is tentative, marked private and transparent
-- | to free/busy searches. It contains no alarms, invites or reservation data.
-- | Reject the entire trip on bad times, overlapping flights or missing airports.
calendar :: Export -> Array Flight -> Either String String
calendar options flights = do
  let stamp = utc options.createdAt
  unless (validId options.tripId)
    (Left "Use an opaque trip ID of 8 to 80 letters, digits or hyphens.")
  when (stamp == "") (Left "Use a creation time with an explicit time zone.")
  when (null flights) (Left "This itinerary has no flights.")
  events <- traverseWithIndex (event stamp) flights
  when (or (zipWith (\a b -> a.finish > b.start) events (drop 1 events)))
    (Left "The flights overlap or are out of order. Check the UTC times.")
  pure $ joinWith "\r\n" $
    [ "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Flight Calendar//PureScript 1.0//EN" ]
      <> map _.text events <> [ "END:VCALENDAR", "" ]
  where
  event stamp i f = do
    let
      start = utc f.departure
      finish = utc f.arrival
      route = f.origin <> " → " <> f.destination
      suffix = if trim f.label == "" then "" else " · " <> trim f.label
      failure msg = Left ("Flight " <> show (i + 1) <> " — " <> msg)
    unless (airport f.origin && airport f.destination)
      (failure "expected two three-letter airport codes.")
    when (start == "") (failure "missing or invalid departure instant.")
    when (finish == "") (failure "missing or invalid arrival instant.")
    when (finish <= start) (failure "arrival must follow departure in absolute time.")
    pure
      { start
      , finish
      , text: joinWith "\r\n"
          [ "BEGIN:VEVENT"
          , "UID:" <> show (i + 1) <> "-" <> options.tripId
          , "DTSTAMP:" <> stamp
          , "DTSTART:" <> start
          , "DTEND:" <> finish
          , summary (route <> suffix)
          , "LOCATION:" <> f.origin
          , "STATUS:TENTATIVE"
          , "CLASS:PRIVATE"
          , "TRANSP:TRANSPARENT"
          , "END:VEVENT"
          ]
      }
