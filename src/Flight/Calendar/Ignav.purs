-- | Read one selected itinerary. Pass the chosen item in the itineraries
-- | array, never the entire search response. One item may include several legs.
module Flight.Calendar.Ignav (readFlights) where

import Prelude

import Data.Array (concatMap, fromFoldable, null)
import Data.Either (Either(..))
import Data.Foldable (any)
import Data.Maybe (Maybe(..), fromMaybe)
import Flight.Calendar (Flight)
import Simple.JSON (readJSON_)

type Segment =
  { departure_airport :: String
  , arrival_airport :: String
  , departure_time_utc :: Maybe String
  , arrival_time_utc :: Maybe String
  , marketing_carrier_code :: Maybe String
  , flight_number :: Maybe String
  }

type Leg = { segments :: Array Segment }

type Itinerary =
  { legs :: Maybe (Array Leg)
  , outbound :: Maybe Leg
  , inbound :: Maybe Leg
  }

-- | Accept the legs of a [flexible search](https://ignav.com/docs/search)
-- | or the outbound and optional inbound of a dedicated search. Discard
-- | prices, identifiers, links and all other metadata. Unknown times become
-- | empty strings so that Flight.Calendar.calendar reports the flight number
-- | and rejects the whole export. Use [exact flight results](https://ignav.com/docs/response-format)
-- | with segments. Date estimates alone contain no flight times.
readFlights :: String -> Either String (Array Flight)
readFlights input = do
  legs <- case readJSON_ input :: Maybe Itinerary of
    Just { legs: Just ls, outbound: Nothing, inbound: Nothing } -> Right ls
    Just { legs: Nothing, outbound: Just out, inbound } -> Right ([ out ] <> fromFoldable inbound)
    _ -> Left "Choose one itinerary with legs or an outbound flight and optional return."
  when (null legs || any (\leg -> null leg.segments) legs)
    (Left "Each leg needs at least one flight segment.")
  pure (map flight (concatMap _.segments legs))
  where
  flight segment =
    { origin: segment.departure_airport
    , destination: segment.arrival_airport
    , label: fromMaybe "" segment.marketing_carrier_code <> fromMaybe "" segment.flight_number
    , departure: fromMaybe "" segment.departure_time_utc
    , arrival: fromMaybe "" segment.arrival_time_utc
    }
