import { useEffect, useState } from "react";
function Weather() {
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    navigator.geolocation.getCurrentPosition(async (w) => {

      try {
        const { latitude, longitude } = w.coords;
        const res = await fetch(
            `https://api.openweathermap.org/data/2.5/weather?lat=${latitude}&lon=${longitude}&units=metric&appid=6d2e645e202ed053239c974742222c76`);
        const data = await res.json();
        setWeather(data);
      } catch (err) { console.log("Weather fetch error:", err)}
      finally {setLoading(false)}
    }, () => setLoading(false));
  }, []);

  if (loading) return <div className="weather-widget">Loading weather...</div>;
  if (!weather?.main || !weather.weather?.[0]) {
    return <div className="weather-widget">Weather unavailable</div>;
  }
  return (
    <div className="weather-widget">
      <strong>{weather.name}</strong>
      <span>{Math.round(weather.main.temp)}°C · {weather.weather[0].description}</span>
    </div>
  )
}
export default Weather;