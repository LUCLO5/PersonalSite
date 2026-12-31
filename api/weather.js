/* The weather where the visitor is, for the construction scene. Vercel tells us the city their
   connection is in; only a rounded position goes on to Open-Meteo, never the visitor's address. */
module.exports = async function (req, res) {
  const lat = parseFloat(req.headers['x-vercel-ip-latitude']);
  const lon = parseFloat(req.headers['x-vercel-ip-longitude']);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(204).end();
  }
  try {
    const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + lat.toFixed(1) + '&longitude=' + lon.toFixed(1) +
      '&current=weather_code,wind_speed_10m&daily=sunrise,sunset&timezone=auto&timeformat=unixtime&forecast_days=1', { signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw new Error('weather ' + r.status);
    const w = await r.json();
    res.setHeader('Cache-Control', 'private, max-age=1800');
    return res.status(200).json({ code: w.current.weather_code, wind: w.current.wind_speed_10m, sunrise: w.daily.sunrise[0], sunset: w.daily.sunset[0] });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(204).end();
  }
};
