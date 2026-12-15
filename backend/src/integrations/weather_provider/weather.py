import asyncio
from typing import Any, Dict, List, Optional
import httpx
from fastapi import HTTPException

from src.utils.settings import settings


TOMORROW_FORECAST_URL = "https://api.tomorrow.io/v4/weather/forecast"


async def get_hourly_and_weekly_weather(
    latitude: float,
    longitude: float,
    hours_limit: int = 72,  # 72h required for 3-day harvest & sowing logic
) -> Dict[str, Any]:
    """
    Fetches 72-hour (1h) and daily/weekly (1d) forecast data from Tomorrow.io v4
    with all fields required by FarmCall's agronomic rule engine:
    - time (UTC ISO string)
    - rainIntensity
    - temperature
    - dewPoint
    - weatherCode
    """
    if not settings.TOMORROW_API_KEY:
        raise HTTPException(
            status_code=500,
            detail="TOMORROW_API_KEY is not configured in environment variables.",
        )

    params = {
        "location": f"{latitude},{longitude}",
        "timesteps": ["1h", "1d"],
        "units": "metric",
        "apikey": settings.TOMORROW_API_KEY,
    }
    headers = {"accept": "application/json"}

    async with httpx.AsyncClient(timeout=15.0) as client:
        try:
            response = await client.get(
                TOMORROW_FORECAST_URL,
                params=params,
                headers=headers,
            )
            response.raise_for_status()
        except httpx.HTTPStatusError as exc:
            raise HTTPException(
                status_code=exc.response.status_code,
                detail=f"Tomorrow.io API error: {exc.response.text}",
            ) from exc
        except httpx.RequestError as exc:
            raise HTTPException(
                status_code=502,
                detail=f"Failed to connect to Tomorrow.io API: {str(exc)}",
            ) from exc

    payload: Dict[str, Any] = response.json()
    timelines = payload.get("timelines", {})

    # 1. Hourly intervals (72 hours for rain/dew phases + 3-day harvest/sowing)
    raw_hourly = timelines.get("hourly", [])[:hours_limit]
    hourly_forecast: List[Dict[str, Any]] = []
    for item in raw_hourly:
        vals = item.get("values", {})
        hourly_forecast.append({
            "time": item.get("time"),
            "temperature": vals.get("temperature"),
            "dewPoint": vals.get("dewPoint"),
            "rainIntensity": vals.get("rainIntensity", 0),
            "weatherCode": vals.get("weatherCode"),
            "humidity": vals.get("humidity"),
            "windSpeed": vals.get("windSpeed"),
            "precipitationProbability": vals.get("precipitationProbability"),
        })

    # 2. Daily / Weekly intervals (5-day outlook)
    raw_daily = timelines.get("daily", [])
    weekly_forecast: List[Dict[str, Any]] = []
    for item in raw_daily:
        vals = item.get("values", {})
        weekly_forecast.append({
            "time": item.get("time"),
            "temperatureMin": vals.get("temperatureMin"),
            "temperatureMax": vals.get("temperatureMax"),
            "rainAccumulationSum": vals.get("rainAccumulationSum", 0),
            "precipitationProbabilityMax": vals.get("precipitationProbabilityMax"),
            "weatherCodeMax": vals.get("weatherCodeMax"),
        })

    return {
        "latitude": latitude,
        "longitude": longitude,
        "hourly": hourly_forecast,
        "weekly": weekly_forecast,
    }


