"use client";

import { useEffect, useMemo, useState } from "react";

type CurrentWeather = {
  name: string;
  sys: { country: string; sunrise: number; sunset: number };
  weather: { main: string; description: string; icon: string }[];
  main: { temp: number; feels_like: number; humidity: number; pressure: number };
  wind: { speed: number; deg: number };
  visibility: number;
  dt: number;
  coord: { lat: number; lon: number };
};

type ForecastItem = {
  dt: number;
  dt_txt: string;
  main: { temp: number; humidity: number };
  weather: { description: string; icon: string }[];
  wind: { speed: number };
};

type ForecastResp = {
  list: ForecastItem[];
};

type AirResp = {
  list: { main: { aqi: number }; components: Record<string, number> }[];
};

function fmtTime(unix: number) {
  return new Date(unix * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function aqiLabel(aqi: number) {
  if (aqi === 1) return "Good";
  if (aqi === 2) return "Fair";
  if (aqi === 3) return "Moderate";
  if (aqi === 4) return "Poor";
  return "Very Poor";
}

export default function Page() {
  const apiKey = process.env.NEXT_PUBLIC_OPENWEATHER_KEY;

  const [query, setQuery] = useState("");
  const [units, setUnits] = useState<"metric" | "imperial">("metric");

  const [loading, setLoading] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [current, setCurrent] = useState<CurrentWeather | null>(null);
  const [forecast, setForecast] = useState<ForecastItem[]>([]);
  const [air, setAir] = useState<AirResp["list"][0] | null>(null);

  const tempUnit = useMemo(() => (units === "metric" ? "°C" : "°F"), [units]);
  const windUnit = useMemo(() => (units === "metric" ? "m/s" : "mph"), [units]);

  async function fetchByCity(city: string) {
    if (!apiKey) return setError("Missing API key: add NEXT_PUBLIC_OPENWEATHER_KEY in .env.local");
    const q = city.trim();
    if (!q) return setError("Enter a city name.");

    setLoading(true);
    setError(null);

    try {
      const curUrl =
        `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(q)}` +
        `&appid=${apiKey}&units=${units}`;

      const curRes = await fetch(curUrl);
      const curJson = await curRes.json();
      if (!curRes.ok) throw new Error(curJson?.message || "Failed to fetch current weather");
      const cur = curJson as CurrentWeather;

      setCurrent(cur);
      await fetchExtras(cur.coord.lat, cur.coord.lon);
    } catch (e: any) {
      setCurrent(null);
      setForecast([]);
      setAir(null);
      setError(e?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function fetchByCoords(lat: number, lon: number) {
    if (!apiKey) return setError("Missing API key: add NEXT_PUBLIC_OPENWEATHER_KEY in .env.local");

    setLoading(true);
    setError(null);

    try {
      const curUrl =
        `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}` +
        `&appid=${apiKey}&units=${units}`;

      const curRes = await fetch(curUrl);
      const curJson = await curRes.json();
      if (!curRes.ok) throw new Error(curJson?.message || "Failed to fetch current weather");
      const cur = curJson as CurrentWeather;

      setCurrent(cur);
      await fetchExtras(lat, lon);
    } catch (e: any) {
      setCurrent(null);
      setForecast([]);
      setAir(null);
      setError(e?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function fetchExtras(lat: number, lon: number) {
    if (!apiKey) return;

    const fcUrl =
      `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}` +
      `&appid=${apiKey}&units=${units}`;
    const fcRes = await fetch(fcUrl);
    const fcJson = await fcRes.json();
    setForecast(fcRes.ok ? (fcJson as ForecastResp).list : []);

    const airUrl =
      `https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}` +
      `&appid=${apiKey}`;
    const airRes = await fetch(airUrl);
    const airJson = await airRes.json();
    setAir(airRes.ok ? (airJson as AirResp).list?.[0] ?? null : null);
  }

  async function useLiveLocation() {
    setError(null);
    if (!navigator.geolocation) return setError("Geolocation not supported in this browser.");

    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setGeoLoading(false);
        const { latitude, longitude } = pos.coords;
        await fetchByCoords(latitude, longitude);
      },
      (err) => {
        setGeoLoading(false);
        setError(err.message || "Location permission denied.");
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  }

  useEffect(() => {
    useLiveLocation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [units]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    fetchByCity(query);
  }

  const heroIcon =
    current?.weather?.[0]?.icon ? `https://openweathermap.org/img/wn/${current.weather[0].icon}@4x.png` : null;

  const nextHours = forecast.slice(0, 8);

  return (
    <main className="min-h-screen bg-[#070A12] text-white">
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute left-1/2 top-[-10%] h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-white/10 blur-[80px]" />
        <div className="absolute right-[-10%] bottom-[-10%] h-[520px] w-[520px] rounded-full bg-white/10 blur-[90px]" />
      </div>

      <div className="mx-auto max-w-5xl px-4 py-6 sm:py-10">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Weather</h1>
            <p className="mt-1 text-white/70">Glassmorphic • Live location • Forecast • AQI</p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={useLiveLocation}
              disabled={geoLoading || loading}
              className="rounded-2xl border border-white/15 bg-white/10 px-4 py-2 backdrop-blur-xl hover:bg-white/15 disabled:opacity-60"
            >
              {geoLoading ? "Locating..." : "Use Live Location"}
            </button>

            <select
              value={units}
              onChange={(e) => setUnits(e.target.value as any)}
              className="rounded-2xl border border-white/15 bg-white/10 px-4 py-2 backdrop-blur-xl"
            >
              <option value="metric">°C</option>
              <option value="imperial">°F</option>
            </select>
          </div>
        </header>

        <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-2 sm:flex-row">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search city… (e.g., Mysuru)"
            className="w-full flex-1 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 outline-none backdrop-blur-xl placeholder:text-white/40"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-2xl bg-white px-5 py-3 font-semibold text-black hover:opacity-95 disabled:opacity-60"
          >
            {loading ? "Loading..." : "Search"}
          </button>
        </form>

        {error && (
          <div className="mt-4 rounded-2xl border border-white/15 bg-red-500/10 p-4 backdrop-blur-xl">
            <div className="font-semibold">Error</div>
            <div className="text-white/80">{error}</div>
          </div>
        )}

        {current && (
          <section className="mt-6 grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2 rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur-xl">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-white/70">Now</div>
                  <div className="mt-1 text-2xl font-bold">
                    {current.name}, {current.sys?.country}
                  </div>
                  <div className="mt-1 text-white/70 capitalize">{current.weather?.[0]?.description}</div>
                </div>

                {heroIcon && <img src={heroIcon} alt="weather" className="h-24 w-24" />}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat label="Temp" value={`${Math.round(current.main.temp)}${tempUnit}`} />
                <Stat label="Feels" value={`${Math.round(current.main.feels_like)}${tempUnit}`} />
                <Stat label="Humidity" value={`${current.main.humidity}%`} />
                <Stat label="Wind" value={`${current.wind.speed} ${windUnit}`} />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat label="Pressure" value={`${current.main.pressure} hPa`} />
                <Stat label="Visibility" value={`${Math.round(current.visibility / 1000)} km`} />
                <Stat label="Sunrise" value={fmtTime(current.sys.sunrise)} />
                <Stat label="Sunset" value={fmtTime(current.sys.sunset)} />
              </div>

              {nextHours.length > 0 && (
                <>
                  <div className="mt-5 text-sm font-semibold text-white/80">Next hours</div>
                  <div className="mt-3 flex gap-3 overflow-x-auto pb-2">
                    {nextHours.map((it) => (
                      <div
                        key={it.dt}
                        className="min-w-[130px] rounded-2xl border border-white/15 bg-white/10 px-3 py-3 backdrop-blur-xl"
                      >
                        <div className="text-white/70 text-sm">
                          {new Date(it.dt * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </div>
                        <div className="mt-1 flex items-center justify-between">
                          <div className="text-lg font-bold">
                            {Math.round(it.main.temp)}
                            {tempUnit}
                          </div>
                          <img
                            src={`https://openweathermap.org/img/wn/${it.weather[0].icon}@2x.png`}
                            alt=""
                            className="h-10 w-10"
                          />
                        </div>
                        <div className="text-xs text-white/70 capitalize">{it.weather[0].description}</div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur-xl">
              <div className="text-white/70">Air Quality</div>

              {air ? (
                <>
                  <div className="mt-2 text-2xl font-extrabold">
                    AQI {air.main.aqi}{" "}
                    <span className="text-white/70 text-base font-semibold">({aqiLabel(air.main.aqi)})</span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <Mini label="PM2.5" value={`${air.components.pm2_5 ?? "-"} µg/m³`} />
                    <Mini label="PM10" value={`${air.components.pm10 ?? "-"} µg/m³`} />
                    <Mini label="CO" value={`${air.components.co ?? "-"} µg/m³`} />
                    <Mini label="NO₂" value={`${air.components.no2 ?? "-"} µg/m³`} />
                    <Mini label="O₃" value={`${air.components.o3 ?? "-"} µg/m³`} />
                    <Mini label="SO₂" value={`${air.components.so2 ?? "-"} µg/m³`} />
                  </div>
                </>
              ) : (
                <div className="mt-3 text-white/70">AQI not available for this location.</div>
              )}
            </div>
          </section>
        )}

        <footer className="mt-10 text-center text-xs text-white/40">
          Built with OpenWeather APIs (Current, Forecast, AQI).
        </footer>
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur-xl">
      <div className="text-xs text-white/60">{label}</div>
      <div className="mt-1 text-lg font-extrabold">{value}</div>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur-xl">
      <div className="text-xs text-white/60">{label}</div>
      <div className="mt-1 text-sm font-bold">{value}</div>
    </div>
  );
}
