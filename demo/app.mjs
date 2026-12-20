import { Left } from "../output/Data.Either/index.js";
import { calendar } from "../output/Flight.Calendar/index.js";
import { readFlights } from "../output/Flight.Calendar.Ignav/index.js";
import samples from "./samples.json";

const byId = id => document.getElementById(id);
const selected = name => document.querySelector('input[name="' + name + '"]:checked').value;
const text = byId("json");
const pick = byId("choice");
const save = byId("save");
const feedback = byId("feedback");
const container = byId("flights");
const airportClock = document.querySelector('input[value="local"]');
let choices = [];
let tripId;
let createdAt;

function duration(ms) {
  const total = Math.floor(ms / 60000);
  const seconds = (ms / 1000) % 60;
  return (total >= 60 ? Math.floor(total / 60) + "h " : "") + (total % 60) + "m" + (seconds ? " " + seconds + "s" : "");
}

function format(instant, zone) {
  const date = new Date(instant);
  const timeZone = zone || "UTC";
  const time = date.toLocaleTimeString("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", second: date.getUTCSeconds() ? "2-digit" : undefined, hourCycle: "h23" });
  const day = date.toLocaleDateString("en-US", { timeZone, month: "short", day: "numeric", year: "numeric" });
  return { time, day };
}

function timed(segment) {
  return [segment.departure_timezone, segment.arrival_timezone].every(zone => {
    if (typeof zone !== "string" || !zone) return false;
    try {
      new Intl.DateTimeFormat("en", { timeZone: zone });
      return true;
    } catch {
      return false;
    }
  });
}

function row(flight, segment, local) {
  const fragment = byId("segment").content.cloneNode(true);
  const put = (className, value) => fragment.querySelector("." + className).textContent = value;
  const departure = format(flight.departure, local && segment.departure_timezone);
  const arrival = format(flight.arrival, local && segment.arrival_timezone);
  put("from", flight.origin);
  put("to", flight.destination);
  put("dep", departure.time);
  put("arr", arrival.time);
  if (departure.time.length > 5 || arrival.time.length > 5) fragment.querySelector(".dep").classList.add("seconds");
  put("date-a", departure.day);
  put("date-b", arrival.day);
  put("number", flight.label || "Flight");
  put("duration", duration(Date.parse(flight.arrival) - Date.parse(flight.departure)));
  return fragment;
}

function separator(previous, next, newLeg) {
  const change = document.createElement("div");
  const gap = duration(Date.parse(next.departure) - Date.parse(previous.arrival));
  const transfer = !newLeg && previous.destination !== next.origin;
  change.className = transfer ? "transfer" : "gap";
  if (newLeg) change.textContent = "Next leg · " + next.origin + " to " + next.destination;
  else if (transfer) change.textContent = "Change airports · " + previous.destination + " → " + next.origin + " · " + gap + " between flights";
  else change.textContent = "Connection in " + next.origin + " · " + gap;
  return change;
}

function reset() {
  if (save.hasAttribute("href")) URL.revokeObjectURL(save.href);
  save.removeAttribute("href");
  byId("export").hidden = true;
  byId("raw").textContent = "";
  container.replaceChildren();
  feedback.textContent = "";
  feedback.className = "";
  airportClock.disabled = true;
}

function message(reason, problem = false) {
  feedback.textContent = reason;
  if (problem) feedback.className = "error";
}

function render() {
  reset();
  const own = selected("source") === "paste";
  if (own && !text.value.trim()) return message("Paste your JSON to see the flights here.");
  if (own && !choices.length) return message("Use valid JSON with at least one itinerary.", true);
  if (own && choices.length > 1 && !pick.value) return message("Choose one result to preview.");
  const itinerary = own ? choices[Number(pick.value)] : samples[selected("sample")];
  const decoded = readFlights(JSON.stringify(itinerary));
  if (decoded instanceof Left) return message(decoded.value0, true);

  const flights = decoded.value0;
  const result = calendar({ tripId, createdAt })(flights);
  if (result instanceof Left) return message(result.value0, true);
  const legs = itinerary.legs ?? [itinerary.outbound, itinerary.inbound].filter(Boolean);
  const localTimesAvailable = legs.every(leg => leg.segments.every(timed));
  airportClock.disabled = !localTimesAvailable;
  const local = localTimesAvailable && selected("clock") === "local";
  if (!localTimesAvailable) {
    feedback.className = "info";
    message("Showing UTC. One or more airport time zones are missing or unrecognized.");
  }
  let i = 0;
  for (const leg of legs) {
    for (const [j, segment] of leg.segments.entries()) {
      if (i) container.append(separator(flights[i - 1], flights[i], j === 0));
      container.append(row(flights[i], segment, local));
      i++;
    }
  }
  byId("raw").textContent = result.value0;
  save.href = URL.createObjectURL(new Blob([result.value0], { type: "text/calendar;charset=utf-8" }));
  save.download = own ? "flights.ics" : "example-flights.ics";
  byId("export").hidden = false;
}

function update() {
  const own = selected("source") === "paste";
  byId("samples").hidden = own;
  byId("paste").hidden = !own;
  byId("pick").hidden = true;
  pick.replaceChildren();
  choices = [];
  if (own && text.value.trim()) {
    let input;
    try {
      input = JSON.parse(text.value);
    } catch {
      reset();
      return message("Check your JSON and paste one itinerary or a response with itineraries.", true);
    }
    choices = Array.isArray(input?.itineraries) ? input.itineraries : [input];
    if (choices.length > 1) {
      pick.add(new Option("Select a flight result…", ""));
      choices.forEach((trip, index) => {
        const leg = trip?.legs?.[0] ?? trip?.outbound;
        const from = leg?.segments?.[0]?.departure_airport;
        const to = leg?.segments?.[leg.segments.length - 1]?.arrival_airport;
        const route = typeof from === "string" && typeof to === "string" ? " · " + from + " → " + to : "";
        pick.add(new Option("Result " + (index + 1) + route, String(index)));
      });
      byId("pick").hidden = false;
    }
  }
  freshTrip();
}

function freshTrip() {
  tripId = crypto.randomUUID();
  createdAt = new Date().toISOString().slice(0, 19) + "Z";
  render();
}

for (const input of document.querySelectorAll('input[type="radio"]')) {
  input.addEventListener("change", input.name === "clock" ? render : update);
}
text.addEventListener("input", update);
pick.addEventListener("change", freshTrip);
byId("edit").addEventListener("click", () => {
  text.value = JSON.stringify(samples[selected("sample")], null, 2);
  document.querySelector('input[value="paste"]').checked = true;
  update();
  text.focus();
});
byId("clear").addEventListener("click", () => {
  text.value = "";
  update();
  text.focus();
});
update();
